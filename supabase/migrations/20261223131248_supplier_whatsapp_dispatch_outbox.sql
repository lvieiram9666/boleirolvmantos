create table public.supplier_whatsapp_dispatches (
 order_id uuid primary key references public.orders(id) on delete restrict,
 state text not null default 'sending' check (state in ('sending','accepted','review')),
 created_at timestamptz not null default now(),
 finished_at timestamptz,
 message_id text,
 error_code text,
 check (state <> 'accepted' or message_id is not null)
);
alter table public.supplier_whatsapp_dispatches enable row level security;
revoke all on public.supplier_whatsapp_dispatches from public,anon,authenticated;
grant select,insert,update on public.supplier_whatsapp_dispatches to service_role;
create function public.supplier_claim_whatsapp_order(p_since timestamptz)
returns jsonb language plpgsql set search_path='' as $$
declare o public.orders%rowtype; items jsonb;
begin
 if p_since is null or p_since>now() then return null; end if;
 select a.* into o from public.orders a
 where a.created_at>=p_since and a.payment_updated_at>=p_since
 and a.payment_provider='mercadopago' and a.payment_status='paid'
 and a.status='confirmed' and a.archived_at is null
 and not exists(select 1 from public.supplier_whatsapp_dispatches d where d.order_id=a.id)
 order by a.created_at,a.id limit 1 for update of a skip locked;
 if not found then return null; end if;
 select coalesce(jsonb_agg(jsonb_build_object('product_id',i.product_id,'product_name',i.product_name,'size',i.size,'quantity',i.quantity,'customization',i.customization) order by i.id),'[]'::jsonb)
 into items from public.order_items i where i.order_id=o.id;
 insert into public.supplier_whatsapp_dispatches(order_id) values(o.id);
 return jsonb_build_object('order_id',o.id,'items',items);
end $$;
revoke all on function public.supplier_claim_whatsapp_order(timestamptz) from public,anon,authenticated;
grant execute on function public.supplier_claim_whatsapp_order(timestamptz) to service_role;
create function public.supplier_finish_whatsapp_order(p_order uuid,p_state text,p_message_id text,p_error text)
returns boolean language plpgsql set search_path='' as $$
begin
 if p_state not in ('accepted','review') or (p_state='accepted' and (p_message_id is null or char_length(p_message_id)>512)) then raise exception 'invalid_dispatch_state';end if;
 update public.supplier_whatsapp_dispatches set state=p_state,finished_at=now(),message_id=p_message_id,error_code=left(p_error,100)
 where order_id=p_order and state='sending';
 return found;
end $$;
revoke all on function public.supplier_finish_whatsapp_order(uuid,text,text,text) from public,anon,authenticated;
grant execute on function public.supplier_finish_whatsapp_order(uuid,text,text,text) to service_role;