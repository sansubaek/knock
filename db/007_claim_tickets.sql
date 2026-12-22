-- 등록권 방식. Supabase > SQL Editor 에 붙여 넣고 한 번 실행한다. 여러 번 실행해도 괜찮다.
-- 004_shop_orders.sql 다음에 실행한다. 이 파일을 먼저 실행하고 나서 홈페이지를 올린다.
--
-- 카드의 코드는 특정 케이스와 짝이 아니다. 아직 주인이 없는 케이스면 어디에든 한 번 쓸 수 있다.
-- 한 번 쓴 카드는 그 케이스에만 묶인다. 그래서 계정을 지운 뒤 같은 카드로 같은 케이스를 다시 등록할 수 있다.
-- 이미 나간 테스트 케이스(claim_mode = 'pair')는 그대로 짝이 맞는 코드만 받는다.

alter table public.qr_codes add column if not exists claim_mode text not null default 'pair';
do $$ begin
  alter table public.qr_codes add constraint qr_codes_claim_mode_chk check (claim_mode in ('pair','ticket'));
exception when duplicate_object then null; end $$;
-- 케이스에 인쇄된 그림. 주문 없이 미리 만들어 둔 재고도 방 테마를 알 수 있게 QR 쪽에 적는다
alter table public.qr_codes add column if not exists design    text;
alter table public.qr_codes add column if not exists model     text;
alter table public.qr_codes add column if not exists case_type text;
-- 재고 묶음 이름과 그 안의 번호 (주문 제작분은 비어 있다)
alter table public.qr_codes add column if not exists batch     text;
alter table public.qr_codes add column if not exists batch_no  int;
create unique index if not exists qr_codes_batch_idx on public.qr_codes (batch, batch_no) where batch is not null;

create table if not exists public.claim_tickets (
  id          bigint generated always as identity primary key,
  code_hmac   text not null unique,                 -- 코드 원문은 저장하지 않는다
  batch       text not null,
  seq         int  not null check (seq between 1 and 9999),
  status      text not null default 'unused' check (status in ('unused','used','void')),
  used_qr     text references public.qr_codes(id) on delete set null,
  used_at     timestamptz,
  created_at  timestamptz not null default now(),
  unique (batch, seq)
);
create index if not exists claim_tickets_used_qr_idx on public.claim_tickets (used_qr) where used_qr is not null;
alter table public.claim_tickets enable row level security;
revoke all on public.claim_tickets from public, anon, authenticated;
grant select, insert, update on public.claim_tickets to service_role;

-- 케이스 등록. 코드 쓰기와 주인 정하기가 한 번에 되거나 둘 다 안 된다.
-- 잠그는 순서는 늘 케이스 -> 등록권이다. 순서가 같아야 서로 기다리다 멈추지 않는다.
create or replace function public.claim_case(p_qr text, p_user uuid, p_page uuid, p_code_hmac text)
returns text language plpgsql security definer set search_path = public as $$
declare q record; t record;
begin
  select id, status, owner_id, claim_mode into q from public.qr_codes where id = p_qr for update;
  if not found or q.status = 'retired' or q.claim_mode <> 'ticket' then return 'no_case'; end if;
  if q.owner_id = p_user then return 'ok'; end if;
  if q.owner_id is not null then return 'taken'; end if;

  select id, status, used_qr into t from public.claim_tickets where code_hmac = p_code_hmac for update;
  if not found then return 'bad_code'; end if;
  if t.status = 'void' then return 'void'; end if;
  if t.status = 'used' and t.used_qr is distinct from p_qr then return 'used'; end if;

  update public.claim_tickets set status = 'used', used_qr = p_qr, used_at = now() where id = t.id;
  update public.qr_codes
     set status = 'active', owner_id = p_user, page_id = p_page, code_used_at = now(), locked_until = null, failed_attempts = 0
   where id = p_qr;
  return 'ok';
end $$;

-- 등록 풀기 (관리자). 케이스를 주인 없는 상태로 돌린다.
-- p_void = true 면 그 케이스에 쓴 카드도 막는다. 남이 등록한 경우에 쓴다.
create or replace function public.release_case(p_qr text, p_void boolean default false)
returns text language plpgsql security definer set search_path = public as $$
declare q record;
begin
  select id, owner_id, claim_mode into q from public.qr_codes where id = p_qr for update;
  if not found then return 'no_case'; end if;
  if q.owner_id is null then return 'not_owned'; end if;
  if p_void then
    if q.claim_mode <> 'ticket' then return 'pair_case'; end if;
    update public.claim_tickets set status = 'void' where used_qr = p_qr;
  end if;
  delete from public.lost_messages where qr_id = p_qr;
  update public.qr_codes
     set status = 'issued', owner_id = null, page_id = null, code_used_at = null, lost_mode = false, lost_note = null
   where id = p_qr;
  return 'ok';
end $$;

revoke all on function public.claim_case(text, uuid, uuid, text) from public, anon, authenticated;
revoke all on function public.release_case(text, boolean) from public, anon, authenticated;
grant execute on function public.claim_case(text, uuid, uuid, text) to service_role;
grant execute on function public.release_case(text, boolean) to service_role;
