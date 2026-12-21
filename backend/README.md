# jkRestaurant Backend (Node.js + Express + Supabase)

REST API for **jkRestaurant** — powers the React Native admin app (`../jkrestaurant-admin`) and the customer QR ordering PWA.

- **Runtime:** Node.js 20+, Express 5 (ESM), Zod validation, Helmet, CORS, rate limiting
- **Database:** Supabase PostgreSQL with RLS, transactional RPCs for pricing/order flow
- **Auth:** Supabase Auth (staff) with role checks (`owner` / `kitchen`) on every route
- **Payments:** Razorpay order creation, signature verification, webhook with idempotency
- **WhatsApp:** Meta WhatsApp Cloud API bill delivery with logs and retry

## 1. Create the database

In a fresh Supabase project open **SQL Editor** and run these files in order (or use `psql`):

| Order | File | What it does |
| ----- | ---- | ------------ |
| 1 | `database/001_schema.sql` | 16 tables, enums, indexes, `updated_at` triggers, Realtime publication |
| 2 | `database/002_functions.sql` | `place_order`, `update_order_status`, `confirm_cash_payment`, `cancel_order`, `mark_payment_paid/failed`, `ensure_invoice`, new-user trigger |
| 3 | `database/003_rls.sql` | Row Level Security policies for every table |
| 4 | `database/seed.sql` | Restaurant, settings, 5 tables + QR tokens, 5 categories, 16 menu items |

Then create the staff logins (uses the service role key, so run it locally, never in the browser):

```powershell
cd backend
Copy-Item .env.example .env   # fill SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY
npm install
npm run seed:data             # optional: applies database/seed.sql via DATABASE_URL
npm run seed:staff
```

`npm run seed:data` needs `DATABASE_URL` (Supabase → Project Settings → Database → connection string) in `.env`; alternatively run `database/seed.sql` in the SQL Editor.

Default seeded accounts (change the passwords before going live):

| Role | Email | Password |
| ---- | ----- | -------- |
| Owner | `owner@jkrestaurant.app` | `Owner@123` |
| Kitchen | `kitchen@jkrestaurant.app` | `Kitchen@123` |

## 2. Run locally

```powershell
npm install
npm run dev        # http://localhost:4000
npm test           # 40 tests (unit + API smoke + real Postgres schema/RLS tests via PGlite)
```

Check `http://localhost:4000/health` — it reports whether Supabase, Razorpay and WhatsApp are configured.

## 3. Environment variables

See `.env.example`. Summary:

| Variable | Purpose |
| -------- | ------- |
| `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` | Server-side database access (service role bypasses RLS — keep it secret) |
| `SUPABASE_ANON_KEY` | Optional, for reference |
| `CORS_ORIGINS` | Comma separated allowed origins (customer PWA, admin web preview) |
| `DEFAULT_RESTAURANT_ID` | `11111111-1111-4111-8111-111111111111` from `seed.sql` |
| `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET` | Razorpay API (test keys first) |
| `RAZORPAY_WEBHOOK_SECRET` | Webhook signature secret from the Razorpay dashboard |
| `WHATSAPP_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID` | Meta WhatsApp Cloud API |
| `WHATSAPP_BILL_TEMPLATE` | Optional approved template name; when empty a plain text bill is sent |
| `WHATSAPP_API_VERSION` | Graph API version, default `v20.0` |

## 4. Connect the admin app

In `../jkrestaurant-admin/.env`:

```env
EXPO_PUBLIC_API_URL=http://localhost:4000
EXPO_PUBLIC_SUPABASE_URL=https://xxxx.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
```

With Supabase configured the app signs in through Supabase Auth and receives Realtime order updates; every REST call goes to `EXPO_PUBLIC_API_URL/api/v1` with the access token.

## 5. Deploy (Render)

- **Build command:** `npm install`
- **Start command:** `npm start`
- **Health check path:** `/health`
- Add the environment variables above in the Render dashboard.
- Razorpay webhook URL: `https://<your-service>.onrender.com/api/v1/webhooks/razorpay` (events: `payment.captured`, `payment.failed`, `order.paid`).

## 6. Project structure

```
database/             SQL migrations + seed (run in order)
scripts/seed-staff.mjs  creates Supabase Auth users + profiles
src/
  app.js              Express app factory (middleware + /api/v1 routes)
  server.js           HTTP entry point
  config.js           env parsing + feature flags
  lib/                supabase client, auth, errors, pricing, order flow, razorpay, whatsapp, mappers
  middleware/         rate limiters
  routes/             auth, restaurant, orders, menu, tables, payments, reports, staff, settings,
                      whatsapp, customer, billing, webhooks
tests/                node:test suites (pricing, order flow, razorpay, whatsapp, API smoke, schema/RLS)
docs/                 API, database and security documentation
```

## API overview (`/api/v1`)

| Module | Endpoints |
| ------ | --------- |
| Auth | `POST /auth/login`, `POST /auth/logout`, `POST /auth/change-password`, `PATCH /auth/profile` |
| Dashboard | `GET /restaurant/dashboard` |
| Orders | `GET /orders`, `GET /orders/:id`, `PATCH /orders/:id/status`, `POST /orders/:id/confirm-cash`, `POST /orders/:id/cancel` |
| Menu | `GET/POST /categories`, `PATCH/DELETE /categories/:id`, `GET/POST /menu`, `PATCH/DELETE /menu/:id`, `PATCH /menu/:id/availability` |
| Tables & QR | `GET/POST /tables`, `PATCH/DELETE /tables/:id`, `POST /qr/:tableId/rotate` |
| Payments | `GET /payments`, `POST /payments/razorpay/verify` |
| Reports | `GET /reports/sales?period=today\|7d\|30d` |
| Staff | `GET/POST /staff`, `PATCH /staff/:id` |
| Settings | `GET /settings`, `PUT /settings` |
| WhatsApp | `POST /whatsapp/send-bill`, `GET /whatsapp/logs`, `POST /whatsapp/retry-failed` |
| Billing | `GET /billing/invoices`, `GET /billing/invoices/:orderId` |
| Customer (public, QR token) | `POST /customer/session`, `GET /customer/menu?qrToken=`, `POST /customer/orders`, `GET /customer/orders/:id?sessionToken=` |
| Webhooks | `POST /webhooks/razorpay` |

Full request/response details: `docs/API_DOCUMENTATION.md`.
