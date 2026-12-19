-- ERP: only explicitly authorized users can manage store data.
alter table public.store_admins enable row level security;
revoke all on public.store_admins from public, anon, authenticated;
grant select on public.store_admins to authenticated;
create policy admin_read_self on public.store_admins for select to authenticated using (user_id = (select auth.uid()));
grant select, insert, update, delete on public.products to authenticated;
create policy erp_admin_manage on public.products for all to authenticated using (exists (select 1 from public.store_admins a where a.user_id = (select auth.uid()))) with check (exists (select 1 from public.store_admins a where a.user_id = (select auth.uid())));
grant select, insert, update, delete on public.product_categories to authenticated;
create policy erp_admin_manage on public.product_categories for all to authenticated using (exists (select 1 from public.store_admins a where a.user_id = (select auth.uid()))) with check (exists (select 1 from public.store_admins a where a.user_id = (select auth.uid())));
grant select, insert, update, delete on public.product_images to authenticated;
create policy erp_admin_manage on public.product_images for all to authenticated using (exists (select 1 from public.store_admins a where a.user_id = (select auth.uid()))) with check (exists (select 1 from public.store_admins a where a.user_id = (select auth.uid())));
grant select, insert, update, delete on public.product_variants to authenticated;
create policy erp_admin_manage on public.product_variants for all to authenticated using (exists (select 1 from public.store_admins a where a.user_id = (select auth.uid()))) with check (exists (select 1 from public.store_admins a where a.user_id = (select auth.uid())));
grant select on public.orders, public.order_items to authenticated;
grant update (status) on public.orders to authenticated;
create policy erp_admin_orders_read on public.orders for select to authenticated using (exists (select 1 from public.store_admins a where a.user_id = (select auth.uid())));
create policy erp_admin_orders_status on public.orders for update to authenticated using (exists (select 1 from public.store_admins a where a.user_id = (select auth.uid()))) with check (exists (select 1 from public.store_admins a where a.user_id = (select auth.uid())));
create policy erp_admin_order_items_read on public.order_items for select to authenticated using (exists (select 1 from public.store_admins a where a.user_id = (select auth.uid())));
create or replace function public.erp_save_product(p jsonb)
returns text language plpgsql security invoker set search_path = '' as $$
declare
  v_id text := p->>'id';
  v_name text := trim(p->>'name');
  v_price integer := (p->>'price_cents')::integer;
begin
  if not (exists (select 1 from public.store_admins a where a.user_id = (select auth.uid()))) then raise exception 'Acesso administrativo obrigatório' using errcode='42501'; end if;
  if v_id is null or v_id !~ '^(album-[0-9]+|manual-[a-f0-9-]{36})$' or v_name is null or length(v_name) not between 1 and 250 or (v_price is not null and v_price not between 0 and 100000000) then raise exception 'Produto inválido'; end if;
  if jsonb_typeof(p->'categories') is distinct from 'array' or jsonb_typeof(p->'images') is distinct from 'array' or jsonb_typeof(p->'variants') is distinct from 'array' then raise exception 'Dados incompletos'; end if;
  if jsonb_array_length(p->'images') > 60 or jsonb_array_length(p->'variants') > 40 then raise exception 'Limite de fotos ou tamanhos excedido'; end if;
  if exists(select 1 from jsonb_array_elements_text(p->'images') i(path) where i.path !~ '^(assets/camisas/|https://)' or length(i.path)>2048) then raise exception 'Endereço de foto inválido'; end if;
  insert into public.products(id, club_id, name, price_cents, active, sort_order)
  values(v_id, nullif(p->>'club_id',''), v_name, v_price, coalesce((p->>'active')::boolean,false), coalesce((select min(sort_order)-1 from public.products),0))
  on conflict(id) do update set club_id=excluded.club_id,name=excluded.name,price_cents=excluded.price_cents,active=excluded.active;
  delete from public.product_categories where product_id=v_id;
  insert into public.product_categories(product_id,category_id)
    select v_id,c from jsonb_array_elements_text(p->'categories') c on conflict do nothing;
  delete from public.product_images where product_id=v_id;
  insert into public.product_images(product_id,position,path)
    select v_id, ord::integer, path from jsonb_array_elements_text(p->'images') with ordinality i(path,ord);
  delete from public.product_variants where product_id=v_id;
  insert into public.product_variants(product_id,size,stock)
    select v_id,trim(x.size),x.stock from jsonb_to_recordset(p->'variants') x(size text,stock integer) where trim(x.size) <> '';
  return v_id;
end;
$$;
revoke all on function public.erp_save_product(jsonb) from public, anon;
grant execute on function public.erp_save_product(jsonb) to authenticated;
-- Keep the previously verified front photo first.
update public.product_images set path=case position when 1 then 'assets/camisas/importacao-202612/252131982/919cbbe387dab6bc2825.jpg' when 4 then 'assets/camisas/importacao-202612/252131982/6900466738e315359cfe.jpg' end where product_id='album-252131982' and position in (1,4);
