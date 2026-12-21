# jkRestaurant — Security Notes

## Authentication & authorization

- Staff sign in with Supabase Auth. The backend verifies the access token with `supabase.auth.getUser(token)` on every request and loads the staff profile (`active = true`) before any handler runs.
- `requireRole('owner')` guards every management route. Kitchen accounts can only read orders and move them forward; the database function `update_order_status` independently rejects `completed` for non-owners and `confirm_cash_payment` / `cancel_order` reject non-owners.
- Disabling a staff member sets `profiles.active = false` (blocks the API immediately) and bans the Auth user.
- The admin app stores its session in AsyncStorage and clears it on logout or on any `401`.

## Pricing & order integrity

- The client only sends `menuItemId` + `quantity`. `place_order` reads prices from `menu_items`, computes GST from `restaurant_settings`, and writes the order, items, history and payment in one transaction.
- Order numbers come from `restaurants.order_counter` (`UPDATE … RETURNING`), so concurrent orders cannot collide.
- `idempotency_key` is unique per restaurant: a retried request returns the original order instead of creating a duplicate.
- Order items store a snapshot of name, price and veg flag, so later menu edits never change old bills.

## Payment security

- Razorpay key secret and webhook secret live only in server environment variables.
- `POST /payments/razorpay/verify` checks the HMAC signature, then re-fetches the payment from Razorpay and verifies `order_id`, `amount` (in paise) and `status = captured` before settling. A browser "success" callback alone never marks an order paid.
- `POST /webhooks/razorpay` verifies the signature against the raw body, records the event id in `webhook_events` (unique) to ignore duplicates, and checks the amount against the stored payment.
- `mark_payment_paid` is idempotent; `mark_payment_failed` never downgrades a paid payment.
- Cash orders stay `payment_status = pending` until the owner confirms; the kitchen cannot accept them before that.

## QR security

- Each table has a random 128-bit token (`crypto.randomBytes(16)`), stored in `qr_codes`; only one active token per table.
- The table number is resolved on the server from the token — customers cannot change it in the URL.
- Rotating a token disables the old one immediately; disabled tables and inactive tokens are rejected.
- Customer order tracking requires the session token that placed the order.

## Database security

- RLS is enabled on all 16 tables. There are no `anon` policies: the customer PWA uses the Express API, not Supabase directly.
- Staff can only read rows of their own restaurant; owner-only tables (`audit_logs`, `whatsapp_logs`, `customer_sessions`, `qr_codes`) are hidden from kitchen accounts.
- No RLS policy allows direct writes to `orders`, `payments` or `order_items`; writes go through the backend or the `security definer` RPCs, whose `execute` privilege is revoked from `public`, `anon` and `authenticated`.
- The service role key is used only on the server and is never shipped to the apps.

## API hardening

- Zod validation on body, query and params; unknown fields are stripped.
- Helmet security headers, CORS allowlist (`CORS_ORIGINS`), JSON body limit 100 KB.
- Rate limits: 600 req / 15 min general, 20 logins / 15 min, 40 customer order/session calls / 10 min.
- Errors return generic messages for 5xx; database error details are not leaked to clients.
- Audit logs record important admin actions (status changes, cash confirmation, cancellations, menu/table/staff/settings changes, WhatsApp bills, QR rotation).

## Privacy

- Only the customer name and WhatsApp number needed for the bill are stored, on the order and the QR session.
- Customer phone numbers are never exposed to other customers; tracking requires the session token.
- WhatsApp messages are sent only after payment is confirmed and only when `whatsapp_bill` is enabled.

## Secrets checklist

- `.env` is git-ignored; `.env.example` documents the keys.
- Use separate Supabase projects / Razorpay keys for development and production.
- Rotate `SUPABASE_SERVICE_ROLE_KEY`, Razorpay secrets and the WhatsApp token if they are ever exposed.
- Change the seeded staff passwords (`Owner@123`, `Kitchen@123`) before going live.
