-- One benefit per CPF across all codes. Existing orders count too.
create or replace function public.check_coupon_cpf() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  doc text;
begin
  select regexp_replace(o.delivery_data->>'cpf','[^0-9]','','g')
    into doc from public.orders o where o.id = new.order_id;
  if doc is null or length(doc) <> 11 then
    raise exception 'coupon_cpf_invalid';
  end if;
  -- Serialize check and insert, including checkouts under different logins.
  perform pg_advisory_xact_lock(hashtextextended('coupon-cpf:' || doc,0));
  if exists (
    select 1 from public.affiliate_commissions a
    join public.orders o on o.id = a.order_id
    where a.order_id <> new.order_id
      and regexp_replace(o.delivery_data->>'cpf','[^0-9]','','g') = doc
      and coalesce(o.payment_status::text,'') not in ('expired','cancelled','rejected')
  ) then
    raise exception 'coupon_cpf_used';
  end if;
  return new;
end $$;
revoke all on function public.check_coupon_cpf() from public, anon, authenticated;
drop trigger if exists check_coupon_cpf on public.affiliate_commissions;
create trigger check_coupon_cpf before insert on public.affiliate_commissions
for each row execute function public.check_coupon_cpf();
