alter table public.orders add column if not exists archived_at timestamptz;
create or replace function public.erp_manage_order(p_id uuid,p_action text)
returns text language plpgsql security invoker set search_path='' as $$
declare o public.orders%rowtype;
begin
 select * into o from public.orders where id=p_id for update;
 if not found then raise exception 'order_not_found'; end if;
 if p_action='archive' then
  update public.orders set archived_at=coalesce(archived_at,now()) where id=p_id;
  return 'archived';
 elsif p_action='restore' then
  update public.orders set archived_at=null where id=p_id;
  return 'restored';
 end if;
 if o.archived_at is not null or o.payment_status<>'paid' then raise exception 'order_action_unavailable'; end if;
 if p_action='ship' and o.status='confirmed' then
  update public.orders set status='shipped' where id=p_id;
  return 'shipped';
 elsif p_action='deliver' and o.status='shipped' then
  update public.orders set status='delivered' where id=p_id;
  return 'delivered';
 end if;
 raise exception 'order_action_unavailable';
end $$;
revoke all on function public.erp_manage_order(uuid,text) from public,anon,authenticated;
grant execute on function public.erp_manage_order(uuid,text) to service_role;
revoke update(status) on public.orders from authenticated;
