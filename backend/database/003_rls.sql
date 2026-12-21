-- jkRestaurant — Row Level Security
-- The Express backend uses the service role key (bypasses RLS) and is the only writer.
-- These policies protect direct anon/authenticated access from the customer PWA and the admin app.

alter table public.restaurants enable row level security;
alter table public.restaurant_settings enable row level security;
alter table public.profiles enable row level security;
alter table public.restaurant_tables enable row level security;
alter table public.qr_codes enable row level security;
alter table public.categories enable row level security;
alter table public.menu_items enable row level security;
alter table public.customer_sessions enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.order_status_history enable row level security;
alter table public.payments enable row level security;
alter table public.invoices enable row level security;
alter table public.whatsapp_logs enable row level security;
alter table public.audit_logs enable row level security;
alter table public.webhook_events enable row level security;

-- ---------------------------------------------------------------------------
-- Restaurant + settings: staff can read their own restaurant
-- ---------------------------------------------------------------------------
create policy "staff read own restaurant" on public.restaurants
  for select to authenticated
  using (id = public.auth_restaurant_id());

create policy "staff read own settings" on public.restaurant_settings
  for select to authenticated
  using (restaurant_id = public.auth_restaurant_id());

-- ---------------------------------------------------------------------------
-- Profiles: own row, or owner reads the whole team
-- ---------------------------------------------------------------------------
create policy "read own profile or team as owner" on public.profiles
  for select to authenticated
  using (
    id = auth.uid()
    or (public.auth_role() = 'owner' and restaurant_id = public.auth_restaurant_id())
  );

create policy "update own profile" on public.profiles
  for update to authenticated
  using (id = auth.uid())
  with check (id = auth.uid());

-- ---------------------------------------------------------------------------
-- Menu + tables: staff read, owner manages
-- ---------------------------------------------------------------------------
create policy "staff read tables" on public.restaurant_tables
  for select to authenticated
  using (restaurant_id = public.auth_restaurant_id());

create policy "owner manages tables" on public.restaurant_tables
  for all to authenticated
  using (restaurant_id = public.auth_restaurant_id() and public.auth_role() = 'owner')
  with check (restaurant_id = public.auth_restaurant_id() and public.auth_role() = 'owner');

create policy "owner reads qr codes" on public.qr_codes
  for select to authenticated
  using (
    public.auth_role() = 'owner'
    and exists (
      select 1 from public.restaurant_tables t
      where t.id = qr_codes.table_id and t.restaurant_id = public.auth_restaurant_id()
    )
  );

create policy "staff read categories" on public.categories
  for select to authenticated
  using (restaurant_id = public.auth_restaurant_id());

create policy "owner manages categories" on public.categories
  for all to authenticated
  using (restaurant_id = public.auth_restaurant_id() and public.auth_role() = 'owner')
  with check (restaurant_id = public.auth_restaurant_id() and public.auth_role() = 'owner');

create policy "staff read menu items" on public.menu_items
  for select to authenticated
  using (restaurant_id = public.auth_restaurant_id());

create policy "owner manages menu items" on public.menu_items
  for all to authenticated
  using (restaurant_id = public.auth_restaurant_id() and public.auth_role() = 'owner')
  with check (restaurant_id = public.auth_restaurant_id() and public.auth_role() = 'owner');

-- ---------------------------------------------------------------------------
-- Orders: staff of the restaurant can read; all writes go through the backend
-- ---------------------------------------------------------------------------
create policy "staff read orders" on public.orders
  for select to authenticated
  using (restaurant_id = public.auth_restaurant_id());

create policy "staff read order items" on public.order_items
  for select to authenticated
  using (
    exists (
      select 1 from public.orders o
      where o.id = order_items.order_id and o.restaurant_id = public.auth_restaurant_id()
    )
  );

create policy "staff read order history" on public.order_status_history
  for select to authenticated
  using (
    exists (
      select 1 from public.orders o
      where o.id = order_status_history.order_id and o.restaurant_id = public.auth_restaurant_id()
    )
  );

create policy "staff read payments" on public.payments
  for select to authenticated
  using (restaurant_id = public.auth_restaurant_id());

create policy "staff read invoices" on public.invoices
  for select to authenticated
  using (restaurant_id = public.auth_restaurant_id());

-- ---------------------------------------------------------------------------
-- Owner-only operational data
-- ---------------------------------------------------------------------------
create policy "owner reads whatsapp logs" on public.whatsapp_logs
  for select to authenticated
  using (restaurant_id = public.auth_restaurant_id() and public.auth_role() = 'owner');

create policy "owner reads customer sessions" on public.customer_sessions
  for select to authenticated
  using (restaurant_id = public.auth_restaurant_id() and public.auth_role() = 'owner');

create policy "owner reads audit logs" on public.audit_logs
  for select to authenticated
  using (restaurant_id = public.auth_restaurant_id() and public.auth_role() = 'owner');

-- webhook_events has RLS enabled with no policies: service role only.
-- customer_sessions, orders, payments etc. have no anon policies: the customer PWA
-- talks to the Express API, never directly to these tables.
