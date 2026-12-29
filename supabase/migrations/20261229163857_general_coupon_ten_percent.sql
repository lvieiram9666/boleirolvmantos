alter table public.affiliate_coupons add column discount_percent integer not null default 5 check(discount_percent in (5,10));
alter table public.affiliate_commissions drop constraint affiliate_commissions_check, drop constraint affiliate_commissions_check1;
alter table public.affiliate_commissions add constraint coupon_discount_commission_check check (
 (commission_cents=discount_cents and discount_cents=round(original_cents::numeric*0.05))
 or (commission_cents=0 and discount_cents=round(original_cents::numeric*0.10))
);
create or replace function public.payment_create_affiliate_order(p_id uuid,p_user uuid,p_total integer,p_fingerprint text,p_delivery jsonb,p_items jsonb,p_code text,p_original integer)
returns jsonb language plpgsql set search_path='' as $$
declare result jsonb; discount integer; percent integer;
begin
 perform pg_advisory_xact_lock(hashtextextended(p_id::text,0));
 if exists(select 1 from public.orders where id=p_id) then
  if not exists(select 1 from public.affiliate_commissions where order_id=p_id and code=p_code and original_cents=p_original) then raise exception 'checkout_conflict'; end if;
  return public.payment_create_order(p_id,p_user,p_total,p_fingerprint,p_delivery,p_items);
 end if;
 select discount_percent into percent from public.affiliate_coupons where code=p_code and active for share;
 if not found then raise exception 'coupon_invalid'; end if;
 discount:=round(p_original::numeric*percent/100);
 if p_original<=0 or discount<=0 or p_total<>p_original-discount then raise exception 'price_changed'; end if;
 result:=public.payment_create_order(p_id,p_user,p_total,p_fingerprint,p_delivery,p_items);
 insert into public.affiliate_commissions(order_id,code,original_cents,discount_cents,commission_cents) values(p_id,p_code,p_original,discount,case when percent=5 then discount else 0 end);
 return result;
end $$;
create or replace function public.affiliate_record_payout(p_id uuid,p_admin uuid,p_reference text) returns boolean language plpgsql set search_path='' as $$
begin
 if not exists(select 1 from public.store_admins where user_id=p_admin) then raise exception 'forbidden'; end if;
 if char_length(trim(coalesce(p_reference,''))) not between 3 and 150 then raise exception 'invalid_reference'; end if;
 perform 1 from public.orders where id=p_id and payment_status='paid' and status='delivered' for update;
 if not found then raise exception 'payout_unavailable'; end if;
 update public.affiliate_commissions set paid_out_at=now(),paid_out_by=p_admin,payout_reference=trim(p_reference)
 where order_id=p_id and commission_cents>0 and paid_out_at is null and delivered_at<=now()-interval '7 days';
 if not found then raise exception 'payout_unavailable'; end if;
 return true;
end $$;