-- 운영에는 있지만 저장소에 SQL이 없던 표와, 어떤 SQL을 실행했는지 적는 표. 여러 번 실행해도 괜찮다.
-- 운영에는 theme_votes 가 이미 있어서 그대로 두고 지나간다. 빈 개발용 DB를 만들 때만 새로 생긴다.
create table if not exists public.theme_votes (
  id          bigint generated always as identity primary key,
  line        text not null check (line in ('bang','dot')),
  picks       smallint[] not null,
  age_band    text,
  voter       text not null,
  net         text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (line, voter)
);
alter table public.theme_votes enable row level security;

-- 009 부터는 SQL 파일마다 마지막에 자기 이름을 적는다. 004~008 을 실행했는지는 표와 칸이 있는지로 확인한다.
create table if not exists public.db_changes (
  name        text primary key,
  applied_at  timestamptz not null default now()
);
alter table public.db_changes enable row level security;
revoke all on public.db_changes from public, anon, authenticated;
grant select, insert on public.db_changes to service_role;

insert into public.db_changes (name) values ('009_missing_tables') on conflict do nothing;
