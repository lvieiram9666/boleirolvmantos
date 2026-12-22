create table public.affiliate_coupons (
 code text primary key check (code ~ '^[A-Z0-9_-]{3,32}$'),
 influencer_name text not null check (char_length(influencer_name) between 1 and 120),
 pix_key text not null default '' check (char_length(pix_key)<=150),
 active boolean not null default true,
 created_at timestamptz not null default now()
);
create table public.affiliate_commissions (
 order_id uuid primary key references public.orders(id) on delete restrict,
 code text not null references public.affiliate_coupons(code) on delete restrict,
 original_cents integer not null check(original_cents>0),
 discount_cents integer not null check(discount_cents>0),
 commission_cents integer not null check(commission_cents=discount_cents),
 delivered_at timestamptz,
 paid_out_at timestamptz,
 paid_out_by uuid,
 payout_reference text,
 created_at timestamptz not null default now(),
 check (discount_cents=round(original_cents::numeric*0.05))
);
create index affiliate_commissions_code_idx on public.affiliate_commissions(code);
alter table public.affiliate_coupons enable row level security;
alter table public.affiliate_commissions enable row level security;
revoke all on public.affiliate_coupons,public.affiliate_commissions from public,anon,authenticated;
grant select,insert,update on public.affiliate_coupons,public.affiliate_commissions to service_role;
create function public.payment_create_affiliate_order(p_id uuid,p_user uuid,p_total integer,p_fingerprint text,p_delivery jsonb,p_items jsonb,p_code text,p_original integer)
returns jsonb language plpgsql set search_path='' as $$
declare result jsonb; discount integer;
begin
 perform pg_advisory_xact_lock(hashtextextended(p_id::text,0));
 if exists(select 1 from public.orders where id=p_id) then
  if not exists(select 1 from public.affiliate_commissions where order_id=p_id and code=p_code and original_cents=p_original) then raise exception 'checkout_conflict'; end if;
  return public.payment_create_order(p_id,p_user,p_total,p_fingerprint,p_delivery,p_items);
 end if;
 perform 1 from public.affiliate_coupons where code=p_code and active for share;
 if not found then raise exception 'coupon_invalid'; end if;
 discount:=round(p_original::numeric*0.05);
 if p_original<=0 or discount<=0 or p_total<>p_original-discount then raise exception 'price_changed'; end if;
 result:=public.payment_create_order(p_id,p_user,p_total,p_fingerprint,p_delivery,p_items);
 insert into public.affiliate_commissions(order_id,code,original_cents,discount_cents,commission_cents) values(p_id,p_code,p_original,discount,discount);
 return result;
end $$;
revoke all on function public.payment_create_affiliate_order(uuid,uuid,integer,text,jsonb,jsonb,text,integer) from public,anon,authenticated;
grant execute on function public.payment_create_affiliate_order(uuid,uuid,integer,text,jsonb,jsonb,text,integer) to service_role;
create function public.affiliate_delivery_stamp() returns trigger language plpgsql set search_path='' as $$
begin
 if new.status='delivered' and old.status is distinct from 'delivered' then
 update public.affiliate_commissions set delivered_at=now() where order_id=new.id and delivered_at is null;
 end if;
 return new;
end $$;
revoke all on function public.affiliate_delivery_stamp() from public,anon,authenticated;
create trigger affiliate_delivery_stamp after update of status on public.orders for each row execute function public.affiliate_delivery_stamp();
create function public.affiliate_record_payout(p_id uuid,p_admin uuid,p_reference text) returns boolean language plpgsql set search_path='' as $$
begin
 if not exists(select 1 from public.store_admins where user_id=p_admin) then raise exception 'forbidden'; end if;
 if char_length(trim(coalesce(p_reference,''))) not between 3 and 150 then raise exception 'invalid_reference'; end if;
 perform 1 from public.orders where id=p_id and payment_status='paid' and status='delivered' for update;
 if not found then raise exception 'payout_unavailable'; end if;
 update public.affiliate_commissions set paid_out_at=now(),paid_out_by=p_admin,payout_reference=trim(p_reference)
 where order_id=p_id and paid_out_at is null and delivered_at<=now()-interval '7 days';
 if not found then raise exception 'payout_unavailable'; end if;
 return true;
end $$;
revoke all on function public.affiliate_record_payout(uuid,uuid,text) from public,anon,authenticated;
grant execute on function public.affiliate_record_payout(uuid,uuid,text) to service_role;