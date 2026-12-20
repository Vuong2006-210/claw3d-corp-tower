-- =============================================================================
-- CLAW3D CORP TOWER — SUPABASE POSTGRESQL SCHEMA (Production 24/7)
-- Chạy script này 1 lần trong Supabase SQL Editor (hoặc qua Supabase MCP)
-- Tuân thủ chuẩn Postgres: timestamptz, JSONB, B-Tree index, RLS bật mặc định
-- =============================================================================

-- 1. Bảng trạng thái đồng bộ tổng (Single Source of Truth cho Business OS + Bot Zalo)
create table if not exists public.claw3d_state (
  id text primary key,
  company_name text not null default 'CLAW3D CORP TOWER',
  payload jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

-- 2. Bảng sản phẩm công khai cho /shop và Kho 3D
create table if not exists public.claw3d_products (
  id text primary key,
  sku text not null unique,
  name text not null,
  category text not null default 'Phần mềm & AI',
  price numeric(15, 0) not null check (price >= 0),
  cost numeric(15, 0) not null default 0 check (cost >= 0),
  stock integer not null default 0 check (stock >= 0),
  image_url text,
  updated_at timestamptz not null default now()
);
create index if not exists idx_claw3d_products_stock on public.claw3d_products (stock);

-- 3. Bảng đơn hàng thật (POS + /shop + SePay/VietQR)
create table if not exists public.claw3d_orders (
  id text primary key,
  source text not null default 'SHOP',
  customer_name text not null,
  customer_phone text not null default '',
  customer_address text not null default '',
  items jsonb not null default '[]'::jsonb,
  voucher_code text,
  discount_amount numeric(15, 0) not null default 0,
  total numeric(15, 0) not null check (total >= 0),
  paid numeric(15, 0) not null default 0 check (paid >= 0),
  debt numeric(15, 0) not null default 0 check (debt >= 0),
  payment_method text not null default 'Chuyển khoản',
  payment_status text not null default 'PENDING', -- PENDING | PAID
  payment_ref text,
  shipping_status text not null default 'Đang đóng gói',
  paid_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists idx_claw3d_orders_created_at on public.claw3d_orders (created_at desc);
create index if not exists idx_claw3d_orders_payment_status on public.claw3d_orders (payment_status);

-- 4. Bảng giao dịch webhook ngân hàng (chống xử lý trùng lặp theo transaction_id)
create table if not exists public.claw3d_bank_transactions (
  id bigint generated always as identity primary key,
  external_tx_id text unique,
  gateway text not null default 'SEPAY',
  order_id text references public.claw3d_orders(id) on delete set null,
  amount numeric(15, 0) not null check (amount > 0),
  content text not null default '',
  matched boolean not null default false,
  received_at timestamptz not null default now()
);
create index if not exists idx_claw3d_bank_tx_order_id on public.claw3d_bank_transactions (order_id);

-- 5. Bảng lịch & nhắc việc cá nhân đồng bộ Bot Thảo Nhyw
create table if not exists public.claw3d_calendar_events (
  id text primary key,
  title text not null,
  event_date text not null, -- YYYY-MM-DD (ICT)
  start_time text not null, -- HH:mm (ICT)
  source text not null default 'MANUAL', -- MANUAL | ZALO | ICS
  reminded boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists idx_claw3d_calendar_date on public.claw3d_calendar_events (event_date, start_time);

-- Bật Row-Level Security (RLS) chuẩn bảo mật Supabase
-- Backend dùng SUPABASE_SERVICE_KEY (service_role) sẽ có toàn quyền đọc/ghi.
alter table public.claw3d_state enable row level security;
alter table public.claw3d_products enable row level security;
alter table public.claw3d_orders enable row level security;
alter table public.claw3d_bank_transactions enable row level security;
alter table public.claw3d_calendar_events enable row level security;

-- Cho phép khách xem danh mục sản phẩm công khai (chỉ đọc)
drop policy if exists "public_read_products" on public.claw3d_products;
create policy "public_read_products"
  on public.claw3d_products
  for select
  to anon, authenticated
  using (true);
