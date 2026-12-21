-- jkRestaurant — Supabase PostgreSQL schema
-- Run in the Supabase SQL editor (or psql) on a fresh project, in order:
--   001_schema.sql -> 002_functions.sql -> 003_rls.sql -> seed.sql

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------------------
-- Enums
-- ---------------------------------------------------------------------------
create type public.staff_role as enum ('owner', 'kitchen');
create type public.order_status as enum ('pending', 'accepted', 'preparing', 'ready', 'served', 'completed', 'cancelled');
create type public.payment_status as enum ('pending', 'paid', 'failed', 'refunded');
create type public.payment_method as enum ('cash', 'online');
create type public.category_kind as enum ('veg', 'nonveg', 'both');
create type public.whatsapp_status as enum ('queued', 'sent', 'failed');

-- ---------------------------------------------------------------------------
-- Restaurant + settings
-- ---------------------------------------------------------------------------
create table public.restaurants (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) > 0),
  address text not null default '',
  phone text not null default '',
  order_counter integer not null default 1000,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.restaurant_settings (
  restaurant_id uuid primary key references public.restaurants(id) on delete cascade,
  gst_enabled boolean not null default true,
  gst_percent numeric(5, 2) not null default 5 check (gst_percent >= 0 and gst_percent <= 28),
  whatsapp_bill boolean not null default true,
  customer_app_url text not null default '',
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Staff profiles (1:1 with auth.users)
-- ---------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  name text not null,
  email text not null,
  role public.staff_role not null default 'kitchen',
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index profiles_restaurant_idx on public.profiles (restaurant_id);
create index profiles_email_idx on public.profiles (lower(email));

-- ---------------------------------------------------------------------------
-- Tables + QR codes
-- ---------------------------------------------------------------------------
create table public.restaurant_tables (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  number integer not null check (number > 0),
  capacity integer not null default 4 check (capacity between 1 and 20),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (restaurant_id, number)
);

create table public.qr_codes (
  id uuid primary key default gen_random_uuid(),
  table_id uuid not null references public.restaurant_tables(id) on delete cascade,
  token text not null unique check (length(token) >= 32),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  disabled_at timestamptz
);
create unique index qr_codes_one_active_per_table on public.qr_codes (table_id) where active;

-- ---------------------------------------------------------------------------
-- Menu
-- ---------------------------------------------------------------------------
create table public.categories (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  name text not null check (length(trim(name)) > 0),
  kind public.category_kind not null default 'veg',
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (restaurant_id, name)
);

create table public.menu_items (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  category_id uuid not null references public.categories(id) on delete restrict,
  name text not null check (length(trim(name)) > 0),
  description text not null default '',
  price numeric(10, 2) not null check (price > 0),
  is_veg boolean not null default true,
  image_url text not null default '',
  available boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index menu_items_restaurant_idx on public.menu_items (restaurant_id);
create index menu_items_category_idx on public.menu_items (category_id);

-- ---------------------------------------------------------------------------
-- Customer QR sessions
-- ---------------------------------------------------------------------------
create table public.customer_sessions (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  table_id uuid not null references public.restaurant_tables(id) on delete cascade,
  session_token text not null unique,
  customer_name text,
  customer_phone text,
  expires_at timestamptz not null default (now() + interval '4 hours'),
  created_at timestamptz not null default now()
);
create index customer_sessions_table_idx on public.customer_sessions (table_id);

-- ---------------------------------------------------------------------------
-- Orders
-- ---------------------------------------------------------------------------
create table public.orders (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  order_number integer not null,
  table_id uuid not null references public.restaurant_tables(id) on delete restrict,
  table_number integer not null,
  customer_session_id uuid references public.customer_sessions(id) on delete set null,
  customer_name text not null,
  customer_phone text not null,
  status public.order_status not null default 'pending',
  payment_status public.payment_status not null default 'pending',
  payment_method public.payment_method not null,
  subtotal numeric(10, 2) not null default 0 check (subtotal >= 0),
  tax numeric(10, 2) not null default 0 check (tax >= 0),
  total numeric(10, 2) not null default 0 check (total >= 0),
  idempotency_key text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (restaurant_id, order_number),
  unique (restaurant_id, idempotency_key)
);
create index orders_restaurant_created_idx on public.orders (restaurant_id, created_at desc);
create index orders_status_idx on public.orders (status);
create index orders_table_idx on public.orders (table_id);
create index orders_payment_status_idx on public.orders (payment_status);

create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  menu_item_id uuid references public.menu_items(id) on delete set null,
  name text not null,
  price numeric(10, 2) not null check (price >= 0),
  quantity integer not null check (quantity > 0 and quantity <= 50),
  is_veg boolean not null default true,
  line_total numeric(10, 2) not null check (line_total >= 0),
  created_at timestamptz not null default now()
);
create index order_items_order_idx on public.order_items (order_id);

create table public.order_status_history (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  status public.order_status not null,
  changed_by uuid references public.profiles(id) on delete set null,
  note text,
  created_at timestamptz not null default now()
);
create index order_status_history_order_idx on public.order_status_history (order_id);

-- ---------------------------------------------------------------------------
-- Payments, invoices, WhatsApp logs
-- ---------------------------------------------------------------------------
create table public.payments (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  amount numeric(10, 2) not null check (amount >= 0),
  currency text not null default 'INR',
  method public.payment_method not null,
  status public.payment_status not null default 'pending',
  razorpay_order_id text unique,
  razorpay_payment_id text unique,
  razorpay_signature text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index payments_order_idx on public.payments (order_id);
create index payments_restaurant_created_idx on public.payments (restaurant_id, created_at desc);

create table public.invoices (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null unique references public.orders(id) on delete cascade,
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  invoice_number text not null,
  subtotal numeric(10, 2) not null,
  tax numeric(10, 2) not null,
  total numeric(10, 2) not null,
  created_at timestamptz not null default now(),
  unique (restaurant_id, invoice_number)
);

create table public.whatsapp_logs (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  order_id uuid not null references public.orders(id) on delete cascade,
  phone text not null,
  template text not null default 'bill',
  status public.whatsapp_status not null default 'queued',
  attempts integer not null default 0,
  provider_message_id text,
  error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index whatsapp_logs_order_idx on public.whatsapp_logs (order_id);
create index whatsapp_logs_status_idx on public.whatsapp_logs (status);

-- ---------------------------------------------------------------------------
-- Audit + webhook idempotency
-- ---------------------------------------------------------------------------
create table public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  actor_id uuid references public.profiles(id) on delete set null,
  actor_role text,
  action text not null,
  entity text not null,
  entity_id text,
  metadata jsonb not null default '{}'::jsonb,
  ip text,
  created_at timestamptz not null default now()
);
create index audit_logs_restaurant_created_idx on public.audit_logs (restaurant_id, created_at desc);

create table public.webhook_events (
  id uuid primary key default gen_random_uuid(),
  provider text not null,
  event_id text not null,
  event_type text,
  payload jsonb not null default '{}'::jsonb,
  processed_at timestamptz,
  created_at timestamptz not null default now(),
  unique (provider, event_id)
);

-- ---------------------------------------------------------------------------
-- updated_at triggers
-- ---------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

do $$
declare
  t text;
begin
  foreach t in array array[
    'restaurants', 'restaurant_settings', 'profiles', 'restaurant_tables', 'categories',
    'menu_items', 'orders', 'payments', 'whatsapp_logs'
  ]
  loop
    execute format('create trigger %I_set_updated_at before update on public.%I for each row execute function public.set_updated_at()', t, t);
  end loop;
end;
$$;

-- ---------------------------------------------------------------------------
-- Realtime: let the admin app subscribe to order changes
-- ---------------------------------------------------------------------------
do $$
begin
  alter publication supabase_realtime add table public.orders;
  alter publication supabase_realtime add table public.order_items;
exception
  when duplicate_object then null;
  when undefined_object then null;
end;
$$;
