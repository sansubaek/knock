-- 스캔 기록이 있는 QR은 지울 수 없게 한다. Supabase > SQL Editor 에 붙여 넣고 한 번 실행한다. 여러 번 실행해도 괜찮다.
-- 전에는 QR을 지우면 스캔 기록도 함께 지워졌다. 지원사업에 낼 숫자라 1년 보관 규칙(006) 말고는 지우지 않는다.
-- 되돌리기: 아래 restrict 를 cascade 로 바꿔 다시 실행한다.
alter table public.scan_logs drop constraint if exists scan_logs_qr_id_fkey;
alter table public.scan_logs add constraint scan_logs_qr_id_fkey
  foreign key (qr_id) references public.qr_codes(id) on delete restrict;
