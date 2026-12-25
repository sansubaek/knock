-- 방 전용 표, 이전 방, 케이스 이력, 약관 동의 기록. 007, 009 다음에 실행한다. 여러 번 실행해도 괜찮다.
-- 기존 표와 내용은 지우지 않는다. 지금 blocks 에 든 방은 서버가 그 회원의 방을 처음 열 때 옮긴다.

-- ─────────────────────────────────────────
-- 1. 방: 회원 한 명에 하나
-- ─────────────────────────────────────────
-- 공개 범위와 분실 설정은 방 내용에서 DB가 직접 뽑는다. 따로 저장하지 않으므로 서로 어긋날 수 없다.
create table if not exists public.rooms (
  owner_id    uuid primary key references public.profiles(id) on delete cascade,
  state       jsonb not null,
  revision    int not null default 1,
  saved_by    text check (char_length(saved_by) <= 40),
  visibility  text not null generated always as (case when state #>> '{set,vis}' = 'me' then 'me' else 'all' end) stored,
  lost_on     boolean not null generated always as (coalesce(state #>> '{set,lost,on}', '') in ('true','1')) stored,
  lost_note   text generated always as (left(state #>> '{set,lost,msg}', 80)) stored,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  constraint rooms_state_chk check (jsonb_typeof(state) = 'object' and pg_column_size(state) <= 2097152)
);

-- 이전 방. before: 바뀌기 전의 방 다섯 개, conflict: 다른 기기가 먼저 저장해서 받지 않은 방 세 개
create table if not exists public.room_versions (
  id        bigint generated always as identity primary key,
  owner_id  uuid not null references public.rooms(owner_id) on delete cascade,
  reason    text not null check (reason in ('before','conflict')),
  state     jsonb not null,
  saved_at  timestamptz not null default now()
);
create index if not exists room_versions_owner_idx on public.room_versions (owner_id, reason, id desc);

-- p_by: 저장하는 화면의 번호. 마지막 저장도 같은 화면이 했다면 그 사이 끼어든 기기가 없으므로 충돌이 아니다.
-- p_base: 그 화면이 마지막으로 받은 저장 번호. 0 이면 방이 없다고 알고 있는 것이고,
--         null 이면 저장 번호를 모르는 예전 화면이라 확인 없이 저장한다.
create or replace function public.save_room(p_user uuid, p_state jsonb, p_base int, p_by text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare r public.rooms%rowtype;
begin
  insert into public.rooms (owner_id, state, saved_by) values (p_user, p_state, p_by) on conflict (owner_id) do nothing;
  if found then return jsonb_build_object('ok', true, 'revision', 1); end if;

  select * into r from public.rooms where owner_id = p_user for update;
  -- 같은 내용을 다시 보냈거나, 같은 화면이 먼저 보낸 저장이 늦게 도착했다
  if r.state = p_state or (r.saved_by = p_by and p_state->'_t' < r.state->'_t') then
    return jsonb_build_object('ok', true, 'revision', r.revision, 'skipped', true);
  end if;

  if p_base is not null and p_base <> r.revision and r.saved_by is distinct from p_by then
    insert into public.room_versions (owner_id, reason, state) values (p_user, 'conflict', p_state);
    delete from public.room_versions where owner_id = p_user and reason = 'conflict' and id not in
      (select id from public.room_versions where owner_id = p_user and reason = 'conflict' order by id desc limit 3);
    return jsonb_build_object('ok', false, 'conflict', true, 'revision', r.revision);
  end if;

  -- 꾸미는 동안 몇 초마다 저장되므로, 이전 방은 다른 화면으로 바뀔 때와 한 시간에 하나씩만 남긴다
  if r.saved_by is distinct from p_by or not exists
    (select 1 from public.room_versions where owner_id = p_user and reason = 'before' and saved_at > now() - interval '1 hour') then
    insert into public.room_versions (owner_id, reason, state) values (p_user, 'before', r.state);
    delete from public.room_versions where owner_id = p_user and reason = 'before' and id not in
      (select id from public.room_versions where owner_id = p_user and reason = 'before' order by id desc limit 5);
  end if;
  update public.rooms set state = p_state, revision = r.revision + 1, saved_by = p_by, updated_at = now() where owner_id = p_user;
  return jsonb_build_object('ok', true, 'revision', r.revision + 1);
end $$;
revoke all on function public.save_room(uuid, jsonb, int, text) from public, anon, authenticated;
grant execute on function public.save_room(uuid, jsonb, int, text) to service_role;

-- ─────────────────────────────────────────
-- 2. 케이스: 주인, 상태, 방이 어긋나지 않게
-- ─────────────────────────────────────────
create or replace function public.guard_case() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'UPDATE' and old.status = 'retired' and new.status = 'active' then
    raise exception '폐기된 케이스는 등록할 수 없습니다 (%)', new.id;
  end if;
  if new.status = 'retired' then
    new.owner_id := null;
    new.page_id := null;
  elsif new.owner_id is null and tg_op = 'UPDATE' and old.owner_id is not null then
    -- 탈퇴하거나 등록을 풀었다. 같은 카드로 다시 등록할 수 있는 상태로 돌린다
    new.status := 'issued';
    new.page_id := null;
    new.code_used_at := null;
    new.lost_mode := false;
    new.lost_note := null;
  elsif new.status = 'active' and new.owner_id is null then
    raise exception '주인이 없는 케이스는 사용 중으로 바꿀 수 없습니다 (%)', new.id;
  elsif new.owner_id is not null and new.status <> 'active' then
    raise exception '주인이 있는 케이스는 사용 중이어야 합니다 (%)', new.id;
  end if;
  if new.page_id is not null and not exists (select 1 from public.pages where id = new.page_id and owner_id = new.owner_id) then
    raise exception '다른 회원의 방에는 연결할 수 없습니다 (%)', new.id;
  end if;
  return new;
end $$;
drop trigger if exists qr_codes_guard on public.qr_codes;
create trigger qr_codes_guard before insert or update of status, owner_id, page_id on public.qr_codes
  for each row execute function public.guard_case();

-- 이력은 QR을 지워도 남아야 하므로 qr_codes 에 묶지 않는다. 탈퇴한 회원의 번호는 지운다.
create table if not exists public.case_events (
  id       bigint generated always as identity primary key,
  qr_id    text not null,
  event    text not null check (event in ('claimed','released','retired')),
  user_id  uuid references public.profiles(id) on delete set null,
  at       timestamptz not null default now()
);
create index if not exists case_events_qr_idx on public.case_events (qr_id, id);
create index if not exists case_events_user_idx on public.case_events (user_id) where user_id is not null;

create or replace function public.log_case_event() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if old.owner_id is not null and new.owner_id is distinct from old.owner_id then
    insert into public.case_events (qr_id, event, user_id)
    values (new.id, case when new.status = 'retired' then 'retired' else 'released' end,
            (select id from public.profiles where id = old.owner_id));
    -- 전 주인에게 온 말과 연락처를 다음 주인이 보지 못하게 한다
    delete from public.lost_messages where qr_id = new.id;
  elsif new.status = 'retired' and old.status is distinct from 'retired' then
    insert into public.case_events (qr_id, event) values (new.id, 'retired');
  end if;
  if new.owner_id is not null and new.owner_id is distinct from old.owner_id then
    insert into public.case_events (qr_id, event, user_id) values (new.id, 'claimed', new.owner_id);
  end if;
  return null;
end $$;
drop trigger if exists qr_codes_log on public.qr_codes;
create trigger qr_codes_log after insert or update of status, owner_id on public.qr_codes
  for each row execute function public.log_case_event();
revoke all on function public.guard_case() from public, anon, authenticated;
revoke all on function public.log_case_event() from public, anon, authenticated;

-- 케이스가 연결된 페이지를 회원이 직접 지우면 케이스만 남아 등록도 방문도 안 된다. 화면에는 없는 기능이라 권한만 닫는다
revoke delete on public.pages from anon, authenticated;
-- 방의 뼈대는 회원 한 명에 하나다. 등록과 저장이 겹쳐도 두 개가 생기지 않는다
create unique index if not exists pages_one_bang_idx on public.pages (owner_id) where line = 'bang';

-- 이미 등록된 케이스의 첫 이력
insert into public.case_events (qr_id, event, user_id, at)
select q.id, 'claimed', q.owner_id, coalesce(q.code_used_at, now()) from public.qr_codes q
 where q.owner_id is not null and not exists (select 1 from public.case_events e where e.qr_id = q.id);

-- ─────────────────────────────────────────
-- 3. 약관 동의: 누가, 어떤 문서의 어떤 판에, 언제
-- ─────────────────────────────────────────
-- 탈퇴하면 함께 지워진다. 얼마 동안 남겨야 하는지는 전문가 확인 뒤 바꾼다.
create table if not exists public.consents (
  id         bigint generated always as identity primary key,
  user_id    uuid not null references public.profiles(id) on delete cascade,
  doc        text not null check (doc in ('terms','privacy','age14')),
  version    text not null check (char_length(version) between 1 and 40),
  agreed_at  timestamptz not null default now(),
  unique (user_id, doc, version)
);

-- ─────────────────────────────────────────
-- 4. 접근 권한: 쓰기는 서버만, 본인은 자기 방과 동의 기록만 본다
-- ─────────────────────────────────────────
alter table public.rooms         enable row level security;
alter table public.room_versions enable row level security;
alter table public.case_events   enable row level security;
alter table public.consents      enable row level security;
revoke all on public.rooms, public.room_versions, public.case_events, public.consents from public, anon, authenticated;
grant select on public.rooms, public.consents to authenticated;
grant select, insert, update, delete on public.rooms, public.room_versions, public.consents to service_role;
grant select on public.case_events to service_role;
drop policy if exists own_select on public.rooms;
create policy own_select on public.rooms for select using (owner_id = auth.uid());
drop policy if exists own_select on public.consents;
create policy own_select on public.consents for select using (user_id = auth.uid());

insert into public.db_changes (name) values ('010_rooms') on conflict do nothing;
