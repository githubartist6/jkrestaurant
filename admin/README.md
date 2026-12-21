# jkRestaurant Admin (React Native + Expo)

Owner and Kitchen admin app for **jkRestaurant** — one Android APK, two role-based dashboards.

- **Owner** — navy + purple dashboard: live orders, cash confirmation, menu, tables, QR codes, payments, reports, staff, settings.
- **Kitchen** — orange + black board: new-order sound alert, large table numbers, Accept → Preparing → Ready → Served.
- **Stack** — Expo SDK 58, Expo Router, Zustand, Axios, Supabase Auth + Realtime, expo-audio, expo-notifications, expo-haptics.

## Run locally

```powershell
cd admin
npm install
npx expo start          # press w for web, a for Android
```

Without environment variables the app runs in **demo mode** on sample restaurant data:

| Role    | Email                     | Password     |
| ------- | ------------------------- | ------------ |
| Owner   | owner@jkrestaurant.app    | Owner@123    |
| Kitchen | kitchen@jkrestaurant.app  | Kitchen@123  |

In demo mode the kitchen board has a `+` button in the header that simulates a new customer order so you can test the sound alert.

## Connect the real backend

The Express + Supabase backend lives in `../jkrestaurant-backend` (schema, RLS, seed, API and setup steps are documented there). After applying `database/001_schema.sql` → `002_functions.sql` → `003_rls.sql` → `seed.sql` and running `npm run seed:staff`, copy `.env.example` to `.env` here and set:

```env
EXPO_PUBLIC_API_URL=http://localhost:4000
EXPO_PUBLIC_SUPABASE_URL=https://xxxx.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
```

For a deployed backend use the Render URL (for example `https://jkrestaurant-api.onrender.com`). `EXPO_PUBLIC_API_URL` must be reachable from the device/browser running the app — `localhost:4000` only works on the same machine, so use a deployed URL (or a tunnel) for the hosted preview and the Android APK.

- **Auth** — when Supabase is configured, sign-in uses `supabase.auth.signInWithPassword` and reads the staff role from `profiles` (`id, name, email, role, restaurant_id, active`). Otherwise it calls `POST /api/v1/auth/login`.
- **Realtime** — subscribes to `postgres_changes` on `orders` and `order_items`; falls back to polling every 8s when only the REST API is configured.
- **API** — every request sends `Authorization: Bearer <access token>`; a `401` signs the user out.

### API endpoints used (`/api/v1`)

| Area      | Endpoints |
| --------- | --------- |
| Auth      | `POST /auth/login`, `POST /auth/logout`, `POST /auth/change-password`, `PATCH /auth/profile` |
| Dashboard | `GET /restaurant/dashboard` |
| Orders    | `GET /orders`, `GET /orders/:id`, `PATCH /orders/:id/status`, `POST /orders/:id/confirm-cash`, `POST /orders/:id/cancel` |
| Menu      | `GET/POST /menu`, `PATCH/DELETE /menu/:id`, `PATCH /menu/:id/availability` |
| Categories| `GET/POST /categories`, `PATCH/DELETE /categories/:id` |
| Tables    | `GET/POST /tables`, `PATCH/DELETE /tables/:id`, `POST /qr/:tableId/rotate` |
| Payments  | `GET /payments` |
| Reports   | `GET /reports/sales?period=today\|7d\|30d` |
| Staff     | `GET/POST /staff`, `PATCH /staff/:id` |
| Settings  | `GET /settings`, `PUT /settings` |
| WhatsApp  | `POST /whatsapp/send-bill` |

The server is the source of truth for prices, tax, payment status and role permissions. The app never confirms a payment from a client-side success callback.

## Build the Android APK (EAS)

```powershell
npm install -g eas-cli
eas login
eas build:configure
eas build -p android --profile preview     # installable APK
eas build -p android --profile production  # Play Store AAB
```

`app.json` already sets the Android package `com.jkrestaurant.admin`, notification permission and the `expo-audio` / `expo-notifications` plugins.

## Project structure

```
src/
  app/
    _layout.tsx            root stack + auth redirect
    login.tsx              staff sign-in (role comes from the account)
    (owner)/               owner tabs: dashboard, orders, menu, tables, more
      account.tsx          profile + change password
      payments.tsx  reports.tsx  staff.tsx  qr.tsx  settings.tsx
    (kitchen)/             kitchen tabs: board, sound, profile
    order/[id].tsx         shared order detail (owner actions vs kitchen actions)
    menu-item.tsx          add / edit food item
  components/              UI kit, order cards, charts, tab bar
  lib/                     api (axios), data gateway, demo backend, supabase, sound, notifications
  store/                   zustand: auth, orders, prefs, toast
  theme/                   owner + kitchen design tokens
```
