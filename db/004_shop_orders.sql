-- PeaPod 케이스 주문표. Supabase > SQL Editor 에 붙여 넣고 한 번 실행한다. 여러 번 실행해도 괜찮다.
-- 기존 orders 표(베타 신청)는 건드리지 않는다.
create table if not exists public.shop_orders (
  id           uuid primary key default gen_random_uuid(),
  order_no     text not null unique,
  status       text not null default 'pending'
               check (status in ('pending','paid','making','shipped','done','canceled','refunded')),
  user_id      uuid references public.profiles(id) on delete set null,
  items        jsonb not null check (jsonb_typeof(items) = 'array'),
  item_total   int not null check (item_total > 0),
  ship_fee     int not null check (ship_fee >= 0),
  total        int not null check (total = item_total + ship_fee),
  name         text not null check (char_length(name) <= 30),
  phone        text not null check (phone ~ '^01[0-9]{8,9}$'),
  email        text not null check (char_length(email) <= 120),
  zip          text not null check (zip ~ '^[0-9]{5}$'),
  addr1        text not null check (char_length(addr1) <= 120),
  addr2        text check (char_length(addr2) <= 80),
  memo         text check (char_length(memo) <= 80),
  agreed_at    timestamptz not null,
  pg_provider  text,
  pg_key       text unique,
  paid_at      timestamptz,
  carrier      text,
  tracking_no  text,
  admin_memo   text,
  is_test      boolean not null default false,
  created_at   timestamptz not null default now()
);
create index if not exists shop_orders_status_idx on public.shop_orders (status, created_at desc);

-- 이름·주소가 들어 있으므로 브라우저에서는 관리자만 읽는다. 주문 저장과 조회는 서버(service_role)만 한다.
alter table public.shop_orders enable row level security;
drop policy if exists admin_all on public.shop_orders;
create policy admin_all on public.shop_orders for all using (public.is_admin()) with check (public.is_admin());

-- 어느 주문의 케이스인지 QR 쪽에 적어 둘 칸
alter table public.qr_codes add column if not exists shop_order_id uuid references public.shop_orders(id) on delete set null;
alter table public.qr_codes add column if not exists shop_unit int check (shop_unit between 1 and 99);
-- 같은 주문의 같은 케이스에 QR이 두 번 나가지 않게 DB에서 막는다 (버튼을 두 번 눌러도 안전)
create unique index if not exists qr_codes_shop_unit_idx on public.qr_codes (shop_order_id, shop_unit) where shop_order_id is not null;
