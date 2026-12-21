# jkRestaurant — Database Schema

Supabase PostgreSQL. Files: `database/001_schema.sql`, `002_functions.sql`, `003_rls.sql`, `seed.sql`.

## Tables

| Table | Purpose | Key columns |
| ----- | ------- | ----------- |
| `restaurants` | Single restaurant profile + `order_counter` used to allocate order numbers atomically | `id`, `name`, `address`, `phone`, `order_counter` |
| `restaurant_settings` | Billing preferences | `restaurant_id` (PK/FK), `gst_enabled`, `gst_percent` (0–28), `whatsapp_bill`, `customer_app_url` |
| `profiles` | Staff accounts, 1:1 with `auth.users` | `id` (PK/FK), `restaurant_id`, `name`, `email`, `role` (`owner`/`kitchen`), `active` |
| `restaurant_tables` | Dining tables | `id`, `restaurant_id`, `number`, `capacity`, `active`, unique `(restaurant_id, number)` |
| `qr_codes` | Secure per-table tokens (history kept, one active per table) | `table_id`, `token` (unique, ≥32 chars), `active`, `disabled_at` |
| `categories` | Menu categories | `restaurant_id`, `name`, `kind` (`veg`/`nonveg`/`both`), `sort_order` |
| `menu_items` | Dishes | `category_id`, `name`, `description`, `price` (>0), `is_veg`, `image_url`, `available` |
| `customer_sessions` | QR scan sessions (4h expiry) | `table_id`, `session_token` (unique), `expires_at` |
| `orders` | Order header | `order_number` (unique per restaurant), `table_id`, `table_number` snapshot, `status`, `payment_status`, `payment_method`, `subtotal`, `tax`, `total`, `idempotency_key` |
| `order_items` | Line items with **name + price snapshot** | `order_id`, `menu_item_id`, `name`, `price`, `quantity`, `is_veg`, `line_total` |
| `order_status_history` | Every status change with actor | `order_id`, `status`, `changed_by`, `note` |
| `payments` | One payment per order | `order_id`, `amount`, `method`, `status`, `razorpay_order_id`, `razorpay_payment_id`, `razorpay_signature` |
| `invoices` | One invoice per order | `order_id` (unique), `invoice_number` (`INV-001042`), totals |
| `whatsapp_logs` | Bill delivery attempts | `order_id`, `phone`, `status` (`queued`/`sent`/`failed`), `attempts`, `provider_message_id`, `error` |
| `audit_logs` | Admin action trail | `actor_id`, `actor_role`, `action`, `entity`, `entity_id`, `metadata`, `ip` |
| `webhook_events` | Idempotency for provider webhooks | unique `(provider, event_id)`, `processed_at` |

## Enums

- `order_status`: `pending`, `accepted`, `preparing`, `ready`, `served`, `completed`, `cancelled`
- `payment_status`: `pending`, `paid`, `failed`, `refunded`
- `payment_method`: `cash`, `online`
- `staff_role`: `owner`, `kitchen`
- `category_kind`: `veg`, `nonveg`, `both`
- `whatsapp_status`: `queued`, `sent`, `failed`

## Indexes

- `orders (restaurant_id, created_at desc)`, `orders (status)`, `orders (table_id)`, `orders (payment_status)`
- `order_items (order_id)`, `order_status_history (order_id)`
- `payments (order_id)`, `payments (restaurant_id, created_at desc)`
- `menu_items (restaurant_id)`, `menu_items (category_id)`
- `qr_codes` partial unique index: one active token per table
- `profiles (restaurant_id)`, `profiles (lower(email))`
- `audit_logs (restaurant_id, created_at desc)`, `whatsapp_logs (order_id)`, `whatsapp_logs (status)`

## Functions (transactions)

| Function | Behaviour |
| -------- | --------- |
| `place_order(...)` | Validates the QR token + active table, checks idempotency key, allocates `order_number` from `restaurants.order_counter`, prices every line from `menu_items` (client prices are ignored), computes GST from `restaurant_settings`, inserts order + items + history + payment in one transaction |
| `update_order_status(order, status, actor)` | Locks the order, checks actor belongs to the restaurant, enforces one-step transitions, blocks `accepted` until `payment_status = 'paid'`, only owner can `completed` |
| `confirm_cash_payment(order, actor)` | Owner only, cash orders only, marks order + payment `paid` |
| `cancel_order(order, actor)` | Owner only, not completed; paid amounts become `refunded` on order + payment |
| `mark_payment_paid(razorpay_order_id, payment_id, signature)` | Idempotent settlement used by verify + webhook |
| `mark_payment_failed(razorpay_order_id)` | Marks failed unless already paid |
| `ensure_invoice(order)` | Creates the invoice once (`INV-` + zero-padded order number) |
| `handle_new_user()` | Trigger on `auth.users` that creates the staff profile from `raw_user_meta_data` |

All functions are `security definer` with `set search_path = public` and `execute` is revoked from `public`, `anon` and `authenticated` — only the backend's service role can call them.

## RLS summary

| Table | anon | kitchen | owner |
| ----- | ---- | ------- | ----- |
| `restaurants`, `restaurant_settings` | — | read own | read own |
| `profiles` | — | read own | read team, update own |
| `restaurant_tables`, `categories`, `menu_items` | — | read own | read + manage own |
| `qr_codes` | — | — | read own |
| `orders`, `order_items`, `order_status_history`, `payments`, `invoices` | — | read own restaurant | read own restaurant |
| `whatsapp_logs`, `customer_sessions`, `audit_logs` | — | — | read own |
| `webhook_events` | — | — | — (service role only) |

No table has an `anon` policy: the customer PWA talks to the Express API, never directly to Supabase. All writes go through the backend (service role) or the RPCs above.

## Realtime

`orders` and `order_items` are added to the `supabase_realtime` publication so the admin app receives live order updates (staff read policies apply).
