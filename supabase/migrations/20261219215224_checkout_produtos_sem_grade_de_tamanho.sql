CREATE OR REPLACE FUNCTION public.payment_create_order(p_id uuid, p_user uuid, p_total integer, p_fingerprint text, p_delivery jsonb, p_items jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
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
  select * into v from public.product_variants where product_id=r.product_id and size=r.size for share;
  if r.qty<=0 then raise exception 'product_unavailable'; end if;
  if not found then
   if r.size is distinct from 'A confirmar' or exists(select 1 from public.product_variants where product_id=r.product_id) then
    raise exception 'product_unavailable';
   end if;
  end if;
 end loop;
 insert into public.orders(id,user_id,total_cents,payment_provider,payment_status,delivery_data,checkout_fingerprint,stock_reserved)
 values(p_id,p_user,p_total,'mercadopago','creating',p_delivery,p_fingerprint,false);
 insert into public.order_items(order_id,product_id,product_name,size,quantity,unit_price_cents,customization)
 select p_id,x->>'product_id',x->>'product_name',x->>'size',(x->>'quantity')::integer,(x->>'unit_price_cents')::integer,coalesce(x->'customization','{}'::jsonb) from jsonb_array_elements(p_items) x;
 return jsonb_build_object('id',p_id,'payment_status','creating','total_cents',p_total);
end $function$;
revoke all on function public.payment_create_order(uuid,uuid,integer,text,jsonb,jsonb) from public,anon,authenticated;
grant execute on function public.payment_create_order(uuid,uuid,integer,text,jsonb,jsonb) to service_role;
