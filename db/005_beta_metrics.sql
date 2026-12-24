-- PeaPod 베타 숫자. Supabase > SQL Editor 에 붙여 넣고 한 번 실행한다. 여러 번 실행해도 괜찮다.
-- 새로 모으는 것은 "주인이 방을 연 날짜" 하나뿐이다. 나머지는 이미 쌓이는 기록에서 센다.

-- 1) 주인이 방을 연 날 (한 사람, 하루에 한 줄)
create table if not exists public.pp_visits (
  user_id   uuid not null references public.profiles(id) on delete cascade,
  day       date not null,
  first_at  timestamptz not null default now(),
  primary key (user_id, day)
);
alter table public.pp_visits enable row level security;
drop policy if exists admin_all on public.pp_visits;
create policy admin_all on public.pp_visits for all using (public.is_admin()) with check (public.is_admin());

-- 2) 베타 케이스 명단: 누구에게 언제 보냈는지. 운영팀·지인 케이스를 숫자에서 빼려고 따로 둔다.
create table if not exists public.pp_beta_cases (
  qr_id        text primary key references public.qr_codes(id) on delete cascade,
  tester       text not null,
  received_on  date not null,
  exclude      boolean not null default false
);
alter table public.pp_beta_cases enable row level security;
drop policy if exists admin_all on public.pp_beta_cases;
create policy admin_all on public.pp_beta_cases for all using (public.is_admin()) with check (public.is_admin());

-- 3) 케이스별 성적표. 등록한 날이 0일째 (한국 시간).
create or replace view public.pp_beta_report with (security_invoker = true) as
with c as (
  select b.qr_id, b.tester, b.received_on, q.owner_id, q.page_id, q.code_used_at,
         (q.code_used_at at time zone 'Asia/Seoul')::date as d0,
         (now() at time zone 'Asia/Seoul')::date as today
  from public.pp_beta_cases b join public.qr_codes q on q.id = b.qr_id
  where not b.exclude
)
select
  c.qr_id, c.tester, c.received_on, c.d0 as registered_on,
  c.today - c.d0 as days_since,
  (select count(*) from public.pp_visits v where v.user_id = c.owner_id and v.day between c.d0 + 1 and c.d0 + 7)  as week1_days,
  (select count(*) from public.pp_visits v where v.user_id = c.owner_id and v.day between c.d0 + 8 and c.d0 + 14) as week2_days,
  (select count(distinct s.visitor_hash) from public.scan_logs s
    where s.qr_id = c.qr_id and not s.is_owner and s.scanned_at >= c.code_used_at and s.scanned_at < c.code_used_at + interval '15 days') as visitors_14d
from c;

-- 4) 한 줄 요약. 분모를 같이 보여 준다 (14일이 안 지난 사람은 2주차 계산에서 뺀다).
create or replace view public.pp_beta_summary with (security_invoker = true) as
select
  count(*)                                                                 as sent,
  count(registered_on)                                                     as registered,
  count(*) filter (where registered_on - received_on <= 3)                 as registered_in_3d,
  count(*) filter (where days_since > 7)                                   as week1_base,
  count(*) filter (where days_since > 7 and week1_days >= 2)               as week1_back_2days,
  count(*) filter (where days_since > 14)                                  as week2_base,
  count(*) filter (where days_since > 14 and week2_days >= 1)              as week2_back,
  count(*) filter (where days_since > 14 and visitors_14d >= 3)            as scanned_by_3plus
from public.pp_beta_report;
