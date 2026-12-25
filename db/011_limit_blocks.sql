-- 블록이 40개인 옛 페이지도 다시 저장되게 한다. 여러 번 실행해도 괜찮다. 앱 배포와 순서를 맞출 필요는 없다.
-- 편집기는 있던 블록도 insert ... on conflict 로 넣는데, 그때마다 자기 자신까지 세어 40개를 넘는다고 막았다.
create or replace function public.limit_blocks() returns trigger
language plpgsql set search_path = public as $$
begin
  if not exists (select 1 from public.blocks where id = new.id and page_id = new.page_id)
     and (select count(*) from public.blocks where page_id = new.page_id) >= 40 then
    raise exception 'too many blocks';
  end if;
  return new;
end;
$$;

insert into public.db_changes (name) values ('011_limit_blocks') on conflict do nothing;
