# jkRestaurant — Full Source Code (Admin App + Backend + Database)

Complete, working source for the **jkRestaurant** QR ordering system's admin side:

| Folder | What it is |
| ------ | ---------- |
| `admin/` | React Native + Expo (SDK 58) app for **Owner** and **Kitchen** — one app, role-based dashboards. Runs on Android (APK via EAS) and in the browser (`expo start --web`). |
| `backend/` | Node.js 20+ / Express 5 REST API (`/api/v1`) with Supabase Auth, RLS-protected PostgreSQL, Razorpay payments, WhatsApp Cloud API bills, reports, audit logs. |
| `backend/database/` | SQL to create the schema, functions, RLS policies and seed data. |
| `backend/docs/` | API, database and security documentation. |

> `.env` files are **not** included (they hold secrets). Copy each `.env.example` to `.env` and fill in your own values.

---

## 1. Prerequisites

- Node.js 20 or newer
- A Supabase project (free tier is enough)
- Optional: Razorpay account (test keys) for online payments
- Optional: Meta WhatsApp Cloud API credentials for sending bills

---

## 2. Database (Supabase)

Open **Supabase -> SQL Editor** and run these files in order:

1. `backend/database/001_schema.sql` — 16 tables, enums, indexes, triggers, Realtime publication
2. `backend/database/002_functions.sql` — `place_order`, order status flow, cash confirmation, cancel, payment settlement, invoices, new-user trigger
3. `backend/database/003_rls.sql` — Row Level Security on every table
4. `backend/database/seed.sql` — restaurant, settings, 5 tables + QR tokens, 5 categories, 16 menu items

(Or run `npm run seed:data` from `backend/` after step 3 — it applies the same seed through the Supabase API.)

---

## 3. Backend

```powershell
cd backend
Copy-Item .env.example .env
# Fill in .env:
#   SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, SUPABASE_ANON_KEY
#   CORS_ORIGINS (comma separated origins allowed to call the API)
#   DEFAULT_RESTAURANT_ID=11111111-1111-4111-8111-111111111111
#   RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET / RAZORPAY_WEBHOOK_SECRET   (optional)
#   WHATSAPP_TOKEN / WHATSAPP_PHONE_NUMBER_ID / WHATSAPP_BILL_TEMPLATE (optional)
npm install
npm run seed:data     # only if you did not run seed.sql in the SQL editor
npm run seed:staff    # creates the owner + kitchen logins
npm start             # http://localhost:4000  (health: /health)
npm test              # 40 tests: unit + API smoke + real Postgres schema/RLS tests
```

Seeded staff accounts (change the passwords before going live):

| Role | Email | Password |
| ---- | ----- | -------- |
| Owner | `owner@jkrestaurant.app` | `Owner@123` |
| Kitchen | `kitchen@jkrestaurant.app` | `Kitchen@123` |

Deploy to Render: build `npm install`, start `npm start`, health check `/health`, add the same environment variables. Razorpay webhook URL: `https://<your-service>.onrender.com/api/v1/webhooks/razorpay` (events `payment.captured`, `payment.failed`, `order.paid`).

---

## 4. Admin app (React Native + Expo)

```powershell
cd admin
Copy-Item .env.example .env
# Fill in .env:
#   EXPO_PUBLIC_API_URL=http://localhost:4000        (must be reachable from the device/browser)
#   EXPO_PUBLIC_SUPABASE_URL=https://xxxx.supabase.co
#   EXPO_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
npm install
npx expo start        # press w for web, a for Android
```

- **Demo mode:** if `EXPO_PUBLIC_API_URL` is empty the app runs on built-in sample data (no backend needed) with `owner@jkrestaurant.app / Owner@123` and `kitchen@jkrestaurant.app / Kitchen@123`.
- **Real mode:** with the env vars above, sign-in goes through Supabase Auth, data comes from the Express API, and new orders arrive live over Supabase Realtime.
- **Android APK:**

```powershell
npm install -g eas-cli
eas login
eas build:configure
eas build -p android --profile preview     # installable APK
eas build -p android --profile production  # Play Store AAB
```

`app.json` already sets the Android package `com.jkrestaurant.admin`, notification permission and the `expo-audio` / `expo-notifications` plugins.

---

## 5. What works

- **Owner:** dashboard (today's sales, orders, pending payments, active tables, 7-day chart, live orders), orders + filters, order detail (status timeline, bill, confirm cash, WhatsApp bill, cancel), menu (items + categories, availability, add/edit/delete), tables, QR codes (per-table secure token, copy/share/rotate), payments, reports (today / 7d / 30d, top items, payment split), staff (create/disable), settings (GST, WhatsApp, restaurant info), profile + change password.
- **Kitchen:** live board (New / Accepted / Preparing / Ready / Served), large table numbers, Accept -> Preparing -> Ready -> Served, new-order sound + vibration + notification, sound settings, profile. Kitchen cannot confirm payments, cancel orders, see reports or settings.
- **Customer API (for the QR PWA):** `POST /api/v1/customer/session`, `GET /api/v1/customer/menu?qrToken=`, `POST /api/v1/customer/orders`, `GET /api/v1/customer/orders/:id?sessionToken=`. Prices and GST are calculated in the database; the client only sends menu item ids and quantities.
- **Payments:** Razorpay order creation, signature verification, webhook with duplicate protection, idempotent settlement. Cash orders stay pending until the owner confirms.
- **Security:** Supabase Auth + role checks on every route, Zod validation, Helmet, CORS allowlist, rate limits, RLS on all tables, service-role key only on the server, audit logs.

## 6. Not included

- The **customer PWA** (QR scan -> menu -> cart -> pay) is not part of this package; the backend endpoints it needs are ready (see above).
- Live Razorpay / WhatsApp credentials — add them to `backend/.env` to enable those features.
