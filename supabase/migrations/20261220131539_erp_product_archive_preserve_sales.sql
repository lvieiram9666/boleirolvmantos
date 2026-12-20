alter table public.products add column if not exists archived_at timestamptz;
alter table public.products add constraint products_archived_not_active check (archived_at is null or not active);
revoke delete on public.products from anon,authenticated;
create or replace function public.erp_manage_product(p_id text,p_action text)
returns text language plpgsql security invoker set search_path='' as $$
declare changed text;
begin
 if not exists(select 1 from public.store_admins where user_id=(select auth.uid())) then raise exception 'admin_required'; end if;
 if p_action='archive' then
  update public.products set active=false,archived_at=coalesce(archived_at,now()) where id=p_id returning id into changed;
 elsif p_action='restore' then
  update public.products set active=false,archived_at=null where id=p_id and archived_at is not null returning id into changed;
 else raise exception 'invalid_action';
 end if;
 if changed is null then raise exception 'product_not_found'; end if;
 return changed;
end $$;
revoke all on function public.erp_manage_product(text,text) from public,anon,authenticated;
grant execute on function public.erp_manage_product(text,text) to authenticated;
