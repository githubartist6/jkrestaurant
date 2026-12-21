# jkRestaurant — API Documentation

Base URL: `https://<backend-host>/api/v1` (local: `http://localhost:4000/api/v1`)

- **Auth:** `Authorization: Bearer <supabase access token>` on every staff route.
- **Errors:** `{ "message": "…", "details"?: [{ "path": "field", "message": "…" }] }` with 400 / 401 / 403 / 404 / 409 / 413 / 502 / 503.
- **Roles:** `owner` (everything), `kitchen` (read orders + move status forward). Kitchen calls to owner routes return 403.
- **Rate limits:** 600 requests / 15 min per IP; 20 logins / 15 min; 40 customer order/session calls / 10 min.

## Health

`GET /health` → `{ ok, service, supabase, razorpay, whatsapp }`

## Auth

| Method | Path | Body | Notes |
| ------ | ---- | ---- | ----- |
| POST | `/auth/login` | `{ email, password }` | → `{ user: { id, name, email, role, restaurantId }, token, refreshToken }` |
| POST | `/auth/logout` | — | Invalidates the session server-side |
| POST | `/auth/change-password` | `{ currentPassword, newPassword }` | New password: 8+ chars, upper, lower, digit |
| PATCH | `/auth/profile` | `{ name }` | Updates the staff display name |

## Dashboard (owner)

`GET /restaurant/dashboard` → `{ todaySales, todayOrders, pendingPayments, pendingPaymentsCount, activeTables, totalTables, weekSales: [{ label, value }], liveOrders: Order[] }`

## Orders (owner + kitchen)

`Order` shape: `{ id, orderNumber, tableId, tableNumber, customerName, customerPhone, status, paymentStatus, paymentMethod, subtotal, tax, total, items: [{ id, menuItemId, name, price, quantity, isVeg }], createdAt, updatedAt, statusHistory: [{ status, at }] }`

| Method | Path | Role | Notes |
| ------ | ---- | ---- | ----- |
| GET | `/orders?status=` | owner, kitchen | Latest 200 orders |
| GET | `/orders/:id` | owner, kitchen | Single order with items + history |
| PATCH | `/orders/:id/status` | owner, kitchen | `{ status }` — one step forward; `accepted` requires `paymentStatus = paid`; `completed` owner only |
| POST | `/orders/:id/confirm-cash` | owner | Marks a cash order paid |
| POST | `/orders/:id/cancel` | owner | Cancels; paid amounts become `refunded` |

## Menu

| Method | Path | Role | Body |
| ------ | ---- | ---- | ---- |
| GET | `/categories` | staff | — |
| POST | `/categories` | owner | `{ name, kind: veg\|nonveg\|both }` |
| PATCH | `/categories/:id` | owner | partial `{ name, kind }` |
| DELETE | `/categories/:id` | owner | 400 if items still use it |
| GET | `/menu` | staff | — |
| POST | `/menu` | owner | `{ name, description?, price, categoryId, isVeg, imageUrl?, available? }` |
| PATCH | `/menu/:id` | owner | partial of the above |
| PATCH | `/menu/:id/availability` | owner | `{ available }` |
| DELETE | `/menu/:id` | owner | Past orders keep their item snapshot |

## Tables & QR (owner)

| Method | Path | Body / Notes |
| ------ | ---- | ------------ |
| GET | `/tables` | `[{ id, number, capacity, active, qrToken, occupied }]` |
| POST | `/tables` | `{ number, capacity, active? }` — creates a 128-bit QR token |
| PATCH | `/tables/:id` | partial `{ number, capacity, active }` |
| DELETE | `/tables/:id` | 400 if the table has an active order |
| POST | `/qr/:tableId/rotate` | Disables the old token and issues a new one |

## Payments

| Method | Path | Role | Notes |
| ------ | ---- | ---- | ----- |
| GET | `/payments` | owner | `[{ id, orderId, orderNumber, tableNumber, amount, method, status, createdAt, reference }]` |
| POST | `/payments/razorpay/verify` | public | `{ razorpay_order_id, razorpay_payment_id, razorpay_signature }` — verifies HMAC, re-fetches the payment from Razorpay, checks order id, amount and `captured` status, then settles idempotently |

## Reports (owner)

`GET /reports/sales?period=today|7d|30d` → `{ period, revenue, orders, avgOrderValue, onlineRevenue, cashRevenue, series: [{ label, value }], topItems: [{ name, quantity, revenue }] }`

## Staff (owner)

| Method | Path | Body |
| ------ | ---- | ---- |
| GET | `/staff` | — |
| POST | `/staff` | `{ name, email, role: owner\|kitchen, password }` — creates the Supabase Auth user + profile |
| PATCH | `/staff/:id` | `{ active }` — cannot disable yourself; disabled accounts are banned in Auth |

## Settings (owner)

`GET /settings` → `{ name, address, phone, gstEnabled, gstPercent, whatsappBill, customerAppUrl }`
`PUT /settings` with the same shape.

## WhatsApp (owner)

| Method | Path | Notes |
| ------ | ---- | ----- |
| POST | `/whatsapp/send-bill` | `{ orderId }` — order must be paid; creates the invoice, sends the bill (template if `WHATSAPP_BILL_TEMPLATE` is set, otherwise text), logs the result |
| GET | `/whatsapp/logs` | Latest 100 delivery logs |
| POST | `/whatsapp/retry-failed` | Retries up to 10 failed messages |

## Billing (owner)

- `GET /billing/invoices` — latest 100 invoices
- `GET /billing/invoices/:orderId` — `{ invoice, restaurant, order }` (creates the invoice if missing)

## Customer (public, QR token)

| Method | Path | Body / Query | Notes |
| ------ | ---- | ------------ | ----- |
| POST | `/customer/session` | `{ qrToken }` | → `{ sessionToken, expiresAt, restaurant, table, settings }` |
| GET | `/customer/menu` | `?qrToken=` | Restaurant, table, categories, available items |
| POST | `/customer/orders` | `{ qrToken, sessionToken?, customerName, customerPhone, paymentMethod, items: [{ menuItemId, quantity }], idempotencyKey? }` | Prices/GST computed in the database. Cash → `{ order, payment: null }`. Online → `{ order, payment: { provider: 'razorpay', keyId, razorpayOrderId, amount, currency } }` |
| GET | `/customer/orders/:id` | `?sessionToken=` | Tracking; only the session that placed the order can read it |

## Webhooks

`POST /webhooks/razorpay` — raw body, header `X-Razorpay-Signature` verified with `RAZORPAY_WEBHOOK_SECRET`. Handles `payment.captured`, `order.paid`, `payment.failed`. Each event id is stored in `webhook_events` (unique) so retries are processed once; amount is checked against the stored payment before marking it paid.
