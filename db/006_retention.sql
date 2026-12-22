-- 개인정보처리방침에 적은 보관 기간대로 지운다. Supabase > SQL Editor 에 붙여 넣고 한 번 실행한다.
-- 004_shop_orders.sql 다음에 실행한다. 하루 한 번 /api/keepalive 가 부른다.
create or replace function public.purge_old_records()
returns jsonb language plpgsql security definer set search_path = public as $$
declare a int; b int; c int; d int;
begin
  -- 방문 기록 1년
  delete from public.scan_logs where scanned_at < now() - interval '1 year';
  get diagnostics a = row_count;
  -- 처리가 끝난 문의 1년. 케이스를 산 사람의 문의는 소비자 불만 기록이라 3년
  delete from public.inquiries i
   where i.status in ('answered','closed')
     and coalesce(i.replied_at, i.created_at) < now() - case
       when exists (select 1 from public.shop_orders o where lower(o.email) = lower(i.email) and o.status <> 'pending') then interval '3 years'
       else interval '1 year' end;
  get diagnostics b = row_count;
  -- 결제하지 않은 주문 30일. 결제 확인이 필요하다고 표시된 주문은 남긴다
  delete from public.shop_orders where status in ('pending','canceled') and paid_at is null and pg_key is null and admin_memo is null
     and created_at < now() - interval '30 days';
  get diagnostics c = row_count;
  -- 거래 기록 5년
  delete from public.shop_orders where created_at < now() - interval '5 years';
  get diagnostics d = row_count;
  return jsonb_build_object('scan_logs', a, 'inquiries', b, 'unpaid', c, 'orders_5y', d);
end $$;
revoke all on function public.purge_old_records() from public, anon, authenticated;
grant execute on function public.purge_old_records() to service_role;
