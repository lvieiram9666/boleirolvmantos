alter table public.orders add column if not exists payment_provider text,
 add column if not exists payment_status text not null default 'not_started',
 add column if not exists mp_order_id text unique,
 add column if not exists payment_checkout_url text,
 add column if not exists payment_updated_at timestamptz,
 add column if not exists delivery_data jsonb,
 add column if not exists checkout_fingerprint text,
 add column if not exists stock_reserved boolean not null default false;
create table if not exists public.store_payment_settings (
 id boolean primary key default true check(id),
 live_enabled boolean not null default false
);
insert into public.store_payment_settings(id) values(true) on conflict do nothing;
alter table public.store_payment_settings enable row level security;
revoke all on public.store_payment_settings from anon,authenticated,public;
grant select,update on public.store_payment_settings to service_role;
grant select,insert,update on public.orders,public.order_items to service_role;
grant select,update on public.product_variants to service_role;
grant select on public.products,public.store_admins to service_role;
create or replace function public.payment_create_order(p_id uuid,p_user uuid,p_total integer,p_fingerprint text,p_delivery jsonb,p_items jsonb)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare o public.orders%rowtype; r record; p record; v record;
begin
 if not exists(select 1 from public.store_payment_settings where id and live_enabled) then raise exception 'payments_disabled'; end if;
 perform pg_advisory_xact_lock(hashtextextended(p_id::text,0));
 select * into o from public.orders where id=p_id;
 if found then
  if o.user_id is distinct from p_user or o.checkout_fingerprint is distinct from p_fingerprint or o.payment_provider is distinct from 'mercadopago' then raise exception 'checkout_conflict'; end if;
  return jsonb_build_object('id',o.id,'payment_status',o.payment_status,'mp_order_id',o.mp_order_id,'checkout_url',o.payment_checkout_url,'total_cents',o.total_cents);
 end if;
 if p_total<=0 or jsonb_typeof(p_items)<>'array' or jsonb_array_length(p_items) not between 1 and 50 then raise exception 'invalid_order'; end if;
 for r in select x->>'product_id' as product_id,x->>'size' as size,sum((x->>'quantity')::integer)::integer as qty from jsonb_array_elements(p_items) x group by 1,2 order by 1,2 loop
  select * into p from public.products where id=r.product_id for share;
  if not found or not p.active then raise exception 'product_unavailable'; end if;
  if exists(select 1 from jsonb_array_elements(p_items) x where x->>'product_id'=r.product_id and ((x->>'source_name') is distinct from p.name or (x->>'source_price')::integer is distinct from p.price_cents)) then raise exception 'price_changed'; end if;
  select * into v from public.product_variants where product_id=r.product_id and size=r.size for update;
  if not found or v.stock is null or v.stock<r.qty or r.qty<=0 then raise exception 'stock_unavailable'; end if;
  update public.product_variants set stock=stock-r.qty where product_id=r.product_id and size=r.size;
 end loop;
 insert into public.orders(id,user_id,total_cents,payment_provider,payment_status,delivery_data,checkout_fingerprint,stock_reserved)
 values(p_id,p_user,p_total,'mercadopago','creating',p_delivery,p_fingerprint,true);
 insert into public.order_items(order_id,product_id,product_name,size,quantity,unit_price_cents,customization)
 select p_id,x->>'product_id',x->>'product_name',x->>'size',(x->>'quantity')::integer,(x->>'unit_price_cents')::integer,coalesce(x->'customization','{}'::jsonb) from jsonb_array_elements(p_items) x;
 return jsonb_build_object('id',p_id,'payment_status','creating','total_cents',p_total);
end $$;
revoke all on function public.payment_create_order(uuid,uuid,integer,text,jsonb,jsonb) from public,anon,authenticated;
grant execute on function public.payment_create_order(uuid,uuid,integer,text,jsonb,jsonb) to service_role;
create or replace function public.payment_sync_order(p_id uuid,p_mp_id text,p_status text,p_total integer,p_paid integer,p_currency text,p_updated timestamptz)
returns boolean language plpgsql security invoker set search_path='' as $$
declare o public.orders%rowtype; r record;
begin
 select * into o from public.orders where id=p_id and payment_provider='mercadopago' for update;
 if not found then return false; end if;
 if o.mp_order_id is not null and o.mp_order_id<>p_mp_id then raise exception 'payment_id_mismatch'; end if;
 if p_currency is distinct from 'BRL' or p_total is distinct from o.total_cents then raise exception 'payment_amount_mismatch'; end if;
 if p_status='paid' and p_paid is distinct from o.total_cents then raise exception 'payment_paid_amount_mismatch'; end if;
 if p_status not in ('pending','paid','cancelled','expired','rejected','refunded','charged_back','review') then raise exception 'invalid_status'; end if;
 if o.payment_updated_at is not null and p_updated<=o.payment_updated_at then return true; end if;
 if o.payment_status in ('paid','refunded','charged_back') and p_status in ('pending','rejected','expired','cancelled') then return true; end if;
 if o.stock_reserved and p_status in ('cancelled','expired') and coalesce(p_paid,0)=0 then
  for r in select product_id,size,sum(quantity)::integer qty from public.order_items where order_id=p_id group by 1,2 order by 1,2 loop
   update public.product_variants set stock=stock+r.qty where product_id=r.product_id and size=r.size and stock is not null;
  end loop;
  o.stock_reserved=false;
 end if;
 update public.orders set mp_order_id=p_mp_id,payment_status=p_status,payment_updated_at=p_updated,stock_reserved=o.stock_reserved,
 status=case when p_status='paid' and status='pending' then 'confirmed' when p_status in ('cancelled','expired') and status='pending' then 'cancelled' else status end
 where id=p_id;
 return true;
end $$;
revoke all on function public.payment_sync_order(uuid,text,text,integer,integer,text,timestamptz) from public,anon,authenticated;
grant execute on function public.payment_sync_order(uuid,text,text,integer,integer,text,timestamptz) to service_role;
