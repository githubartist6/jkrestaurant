-- jkRestaurant — database functions (transactions, pricing, order flow)
-- All money is calculated here from menu_items + restaurant_settings, never from the client.

-- ---------------------------------------------------------------------------
-- New auth user -> staff profile
-- ---------------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_restaurant uuid;
  v_role public.staff_role;
begin
  v_restaurant := nullif(new.raw_user_meta_data ->> 'restaurant_id', '')::uuid;
  if v_restaurant is null then
    select id into v_restaurant from public.restaurants order by created_at limit 1;
  end if;
  if v_restaurant is null then
    return new;
  end if;

  begin
    v_role := coalesce((new.raw_user_meta_data ->> 'role')::public.staff_role, 'kitchen');
  exception when others then
    v_role := 'kitchen';
  end;

  insert into public.profiles (id, restaurant_id, name, email, role, active)
  values (
    new.id,
    v_restaurant,
    coalesce(nullif(trim(new.raw_user_meta_data ->> 'name'), ''), split_part(new.email, '@', 1)),
    new.email,
    v_role,
    true
  )
  on conflict (id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- RLS helpers
-- ---------------------------------------------------------------------------
create or replace function public.auth_restaurant_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select restaurant_id from public.profiles where id = auth.uid() and active = true
$$;

create or replace function public.auth_role()
returns public.staff_role
language sql
stable
security definer
set search_path = public
as $$
  select role from public.profiles where id = auth.uid() and active = true
$$;

-- ---------------------------------------------------------------------------
-- place_order: validates the QR token, prices every line from the menu,
-- computes GST, allocates the order number and writes order + items + history + payment
-- in one transaction. Safe to retry with the same idempotency key.
-- ---------------------------------------------------------------------------
create or replace function public.place_order(
  p_restaurant_id uuid,
  p_qr_token text,
  p_customer_name text,
  p_customer_phone text,
  p_payment_method public.payment_method,
  p_items jsonb,
  p_idempotency_key text default null,
  p_session_id uuid default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_table public.restaurant_tables;
  v_settings public.restaurant_settings;
  v_order public.orders;
  v_existing public.orders;
  v_menu public.menu_items;
  v_item record;
  v_qty integer;
  v_count integer := 0;
  v_subtotal numeric(10, 2) := 0;
  v_tax numeric(10, 2) := 0;
  v_total numeric(10, 2) := 0;
  v_order_number integer;
begin
  if p_customer_name is null or length(trim(p_customer_name)) < 2 then
    raise exception 'Customer name is required' using errcode = '22023';
  end if;
  if p_customer_phone is null or p_customer_phone !~ '^\+?[0-9]{10,15}$' then
    raise exception 'A valid WhatsApp number is required' using errcode = '22023';
  end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'Cart is empty' using errcode = '22023';
  end if;
  if jsonb_array_length(p_items) > 50 then
    raise exception 'Too many items in one order' using errcode = '22023';
  end if;

  if p_idempotency_key is not null then
    select * into v_existing
    from public.orders
    where restaurant_id = p_restaurant_id and idempotency_key = p_idempotency_key;
    if found then
      return jsonb_build_object(
        'order_id', v_existing.id,
        'order_number', v_existing.order_number,
        'subtotal', v_existing.subtotal,
        'tax', v_existing.tax,
        'total', v_existing.total,
        'duplicate', true
      );
    end if;
  end if;

  select t.* into v_table
  from public.restaurant_tables t
  join public.qr_codes q on q.table_id = t.id and q.active
  where t.restaurant_id = p_restaurant_id
    and q.token = p_qr_token
    and t.active;
  if not found then
    raise exception 'This QR code is not valid or the table is disabled' using errcode = '22023';
  end if;

  select * into v_settings from public.restaurant_settings where restaurant_id = p_restaurant_id;
  if not found then
    raise exception 'Restaurant settings are missing' using errcode = 'P0002';
  end if;

  update public.restaurants
  set order_counter = order_counter + 1
  where id = p_restaurant_id
  returning order_counter into v_order_number;

  insert into public.orders (
    restaurant_id, order_number, table_id, table_number, customer_session_id,
    customer_name, customer_phone, status, payment_status, payment_method,
    subtotal, tax, total, idempotency_key
  )
  values (
    p_restaurant_id, v_order_number, v_table.id, v_table.number, p_session_id,
    trim(p_customer_name), p_customer_phone, 'pending', 'pending', p_payment_method,
    0, 0, 0, p_idempotency_key
  )
  returning * into v_order;

  for v_item in
    select * from jsonb_to_recordset(p_items) as x(menu_item_id uuid, quantity integer)
  loop
    v_qty := coalesce(v_item.quantity, 0);
    if v_qty < 1 or v_qty > 20 then
      raise exception 'Invalid quantity for one of the items' using errcode = '22023';
    end if;

    select * into v_menu
    from public.menu_items
    where id = v_item.menu_item_id
      and restaurant_id = p_restaurant_id
      and available;
    if not found then
      raise exception 'One of the items is no longer available' using errcode = '22023';
    end if;

    insert into public.order_items (order_id, menu_item_id, name, price, quantity, is_veg, line_total)
    values (v_order.id, v_menu.id, v_menu.name, v_menu.price, v_qty, v_menu.is_veg, v_menu.price * v_qty);

    v_subtotal := v_subtotal + (v_menu.price * v_qty);
    v_count := v_count + 1;
  end loop;

  if v_count = 0 then
    raise exception 'Cart is empty' using errcode = '22023';
  end if;

  v_tax := case
    when v_settings.gst_enabled then round(v_subtotal * v_settings.gst_percent / 100.0, 2)
    else 0
  end;
  v_total := v_subtotal + v_tax;

  update public.orders
  set subtotal = v_subtotal, tax = v_tax, total = v_total
  where id = v_order.id
  returning * into v_order;

  insert into public.order_status_history (order_id, status, note)
  values (v_order.id, 'pending', 'Order placed by customer');

  insert into public.payments (order_id, restaurant_id, amount, method, status)
  values (v_order.id, p_restaurant_id, v_total, p_payment_method, 'pending');

  return jsonb_build_object(
    'order_id', v_order.id,
    'order_number', v_order.order_number,
    'subtotal', v_subtotal,
    'tax', v_tax,
    'total', v_total,
    'duplicate', false
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- update_order_status: enforces the order flow and role rules in the database
-- ---------------------------------------------------------------------------
create or replace function public.update_order_status(
  p_order_id uuid,
  p_status public.order_status,
  p_actor uuid
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_order public.orders;
  v_actor public.profiles;
  v_allowed boolean := false;
begin
  select * into v_order from public.orders where id = p_order_id for update;
  if not found then
    raise exception 'Order not found' using errcode = 'P0002';
  end if;

  select * into v_actor from public.profiles where id = p_actor and active;
  if not found or v_actor.restaurant_id <> v_order.restaurant_id then
    raise exception 'Not authorised for this order' using errcode = '42501';
  end if;

  if v_order.status = 'cancelled' then
    raise exception 'This order was cancelled' using errcode = '22023';
  end if;
  if v_order.status = 'completed' then
    raise exception 'This order is already completed' using errcode = '22023';
  end if;

  v_allowed := (v_order.status = 'pending' and p_status = 'accepted')
    or (v_order.status = 'accepted' and p_status = 'preparing')
    or (v_order.status = 'preparing' and p_status = 'ready')
    or (v_order.status = 'ready' and p_status = 'served')
    or (v_order.status = 'served' and p_status = 'completed');

  if not v_allowed then
    raise exception 'Invalid status change from % to %', v_order.status, p_status using errcode = '22023';
  end if;

  if p_status = 'accepted' and v_order.payment_status <> 'paid' then
    raise exception 'Payment is not confirmed yet. Confirm the cash payment first.' using errcode = '22023';
  end if;

  if p_status = 'completed' and v_actor.role <> 'owner' then
    raise exception 'Only the owner can complete an order' using errcode = '42501';
  end if;

  update public.orders set status = p_status where id = p_order_id returning * into v_order;
  insert into public.order_status_history (order_id, status, changed_by) values (p_order_id, p_status, p_actor);

  return jsonb_build_object('id', v_order.id, 'status', v_order.status);
end;
$$;

-- ---------------------------------------------------------------------------
-- confirm_cash_payment: owner confirms cash received at the table
-- ---------------------------------------------------------------------------
create or replace function public.confirm_cash_payment(p_order_id uuid, p_actor uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_order public.orders;
  v_actor public.profiles;
begin
  select * into v_order from public.orders where id = p_order_id for update;
  if not found then
    raise exception 'Order not found' using errcode = 'P0002';
  end if;

  select * into v_actor from public.profiles where id = p_actor and active;
  if not found or v_actor.restaurant_id <> v_order.restaurant_id or v_actor.role <> 'owner' then
    raise exception 'Only the owner can confirm cash payments' using errcode = '42501';
  end if;

  if v_order.payment_method <> 'cash' then
    raise exception 'This is not a cash order' using errcode = '22023';
  end if;
  if v_order.status = 'cancelled' then
    raise exception 'This order was cancelled' using errcode = '22023';
  end if;
  if v_order.payment_status = 'paid' then
    raise exception 'Payment is already confirmed' using errcode = '22023';
  end if;

  update public.orders set payment_status = 'paid' where id = p_order_id returning * into v_order;
  update public.payments set status = 'paid' where order_id = p_order_id and method = 'cash';

  return jsonb_build_object('id', v_order.id, 'payment_status', v_order.payment_status);
end;
$$;

-- ---------------------------------------------------------------------------
-- cancel_order: owner cancels; paid amounts are marked for refund
-- ---------------------------------------------------------------------------
create or replace function public.cancel_order(p_order_id uuid, p_actor uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_order public.orders;
  v_actor public.profiles;
  v_payment public.payment_status;
begin
  select * into v_order from public.orders where id = p_order_id for update;
  if not found then
    raise exception 'Order not found' using errcode = 'P0002';
  end if;

  select * into v_actor from public.profiles where id = p_actor and active;
  if not found or v_actor.restaurant_id <> v_order.restaurant_id or v_actor.role <> 'owner' then
    raise exception 'Only the owner can cancel orders' using errcode = '42501';
  end if;

  if v_order.status = 'completed' then
    raise exception 'Completed orders cannot be cancelled' using errcode = '22023';
  end if;
  if v_order.status = 'cancelled' then
    return jsonb_build_object('id', v_order.id, 'status', v_order.status, 'payment_status', v_order.payment_status);
  end if;

  v_payment := case when v_order.payment_status = 'paid' then 'refunded'::public.payment_status else v_order.payment_status end;

  update public.orders
  set status = 'cancelled', payment_status = v_payment
  where id = p_order_id
  returning * into v_order;

  update public.payments set status = v_payment where order_id = p_order_id;
  insert into public.order_status_history (order_id, status, changed_by, note)
  values (p_order_id, 'cancelled', p_actor, 'Cancelled by owner');

  return jsonb_build_object('id', v_order.id, 'status', v_order.status, 'payment_status', v_order.payment_status);
end;
$$;

-- ---------------------------------------------------------------------------
-- mark_payment_paid / mark_payment_failed: idempotent Razorpay settlement
-- ---------------------------------------------------------------------------
create or replace function public.mark_payment_paid(
  p_razorpay_order_id text,
  p_razorpay_payment_id text,
  p_signature text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_payment public.payments;
begin
  select * into v_payment from public.payments where razorpay_order_id = p_razorpay_order_id for update;
  if not found then
    raise exception 'Payment not found for this Razorpay order' using errcode = 'P0002';
  end if;

  if v_payment.status = 'paid' then
    return jsonb_build_object('order_id', v_payment.order_id, 'already_paid', true);
  end if;

  update public.payments
  set status = 'paid',
      razorpay_payment_id = coalesce(p_razorpay_payment_id, razorpay_payment_id),
      razorpay_signature = coalesce(p_signature, razorpay_signature)
  where id = v_payment.id;

  update public.orders set payment_status = 'paid' where id = v_payment.order_id;

  return jsonb_build_object('order_id', v_payment.order_id, 'already_paid', false);
end;
$$;

create or replace function public.mark_payment_failed(p_razorpay_order_id text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_payment public.payments;
begin
  select * into v_payment from public.payments where razorpay_order_id = p_razorpay_order_id for update;
  if not found then
    raise exception 'Payment not found for this Razorpay order' using errcode = 'P0002';
  end if;

  if v_payment.status = 'paid' then
    return jsonb_build_object('order_id', v_payment.order_id, 'ignored', true);
  end if;

  update public.payments set status = 'failed' where id = v_payment.id;
  update public.orders set payment_status = 'failed' where id = v_payment.order_id and payment_status <> 'paid';

  return jsonb_build_object('order_id', v_payment.order_id, 'ignored', false);
end;
$$;

-- ---------------------------------------------------------------------------
-- ensure_invoice: one invoice per order, numbered from the order number
-- ---------------------------------------------------------------------------
create or replace function public.ensure_invoice(p_order_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_order public.orders;
  v_invoice public.invoices;
begin
  select * into v_order from public.orders where id = p_order_id;
  if not found then
    raise exception 'Order not found' using errcode = 'P0002';
  end if;

  select * into v_invoice from public.invoices where order_id = p_order_id;
  if found then
    return to_jsonb(v_invoice);
  end if;

  insert into public.invoices (order_id, restaurant_id, invoice_number, subtotal, tax, total)
  values (
    v_order.id,
    v_order.restaurant_id,
    'INV-' || lpad(v_order.order_number::text, 6, '0'),
    v_order.subtotal,
    v_order.tax,
    v_order.total
  )
  on conflict (order_id) do nothing
  returning * into v_invoice;

  if v_invoice is null then
    select * into v_invoice from public.invoices where order_id = p_order_id;
  end if;

  return to_jsonb(v_invoice);
end;
$$;

-- Only the backend (service role) and the security definer functions above may call these.
revoke all on function public.place_order(uuid, text, text, text, public.payment_method, jsonb, text, uuid) from public, anon, authenticated;
revoke all on function public.update_order_status(uuid, public.order_status, uuid) from public, anon, authenticated;
revoke all on function public.confirm_cash_payment(uuid, uuid) from public, anon, authenticated;
revoke all on function public.cancel_order(uuid, uuid) from public, anon, authenticated;
revoke all on function public.mark_payment_paid(text, text, text) from public, anon, authenticated;
revoke all on function public.mark_payment_failed(text) from public, anon, authenticated;
revoke all on function public.ensure_invoice(uuid) from public, anon, authenticated;
grant execute on function public.place_order(uuid, text, text, text, public.payment_method, jsonb, text, uuid) to service_role;
grant execute on function public.update_order_status(uuid, public.order_status, uuid) to service_role;
grant execute on function public.confirm_cash_payment(uuid, uuid) to service_role;
grant execute on function public.cancel_order(uuid, uuid) to service_role;
grant execute on function public.mark_payment_paid(text, text, text) to service_role;
grant execute on function public.mark_payment_failed(text) to service_role;
grant execute on function public.ensure_invoice(uuid) to service_role;
