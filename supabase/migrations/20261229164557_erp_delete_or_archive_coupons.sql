alter table public.affiliate_coupons add column archived_at timestamptz;
alter table public.affiliate_coupons add constraint affiliate_coupons_archived_inactive check(archived_at is null or not active);
create function public.affiliate_delete_coupon(p_code text,p_admin uuid) returns text language plpgsql set search_path='' as $$
begin
 if not exists(select 1 from public.store_admins where user_id=p_admin) then raise exception 'forbidden'; end if;
 perform 1 from public.affiliate_coupons where code=p_code for update;
 if not found then raise exception 'coupon_not_found'; end if;
 if exists(select 1 from public.affiliate_commissions where code=p_code) then
  update public.affiliate_coupons set active=false,archived_at=coalesce(archived_at,now()) where code=p_code;
  return 'archived';
 end if;
 delete from public.affiliate_coupons where code=p_code;
 return 'deleted';
end $$;
revoke all on function public.affiliate_delete_coupon(text,uuid) from public,anon,authenticated;
grant execute on function public.affiliate_delete_coupon(text,uuid) to service_role;