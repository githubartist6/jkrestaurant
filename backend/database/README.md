# Applying the database

Run these files in order on a fresh Supabase project.

## Option A — Supabase SQL Editor (no tools needed)

1. Open your Supabase project → **SQL Editor** → **New query**.
2. Paste and run `001_schema.sql`.
3. Paste and run `002_functions.sql`.
4. Paste and run `003_rls.sql`.
5. Paste and run `seed.sql`.
6. Locally, create the staff logins: `npm run seed:staff` (needs `SUPABASE_URL` + `SUPABASE_SERVICE_ROLE_KEY` in `backend/.env`).

To apply only the seed data from the command line instead of the SQL Editor, add `DATABASE_URL` to `backend/.env` and run `npm run seed:data`.

## Option B — psql

```powershell
psql "$env:DATABASE_URL" -f database/001_schema.sql
psql "$env:DATABASE_URL" -f database/002_functions.sql
psql "$env:DATABASE_URL" -f database/003_rls.sql
psql "$env:DATABASE_URL" -f database/seed.sql
```

`DATABASE_URL` is the **Session pooler** connection string from Supabase → Project Settings → Database.

## Verify

```sql
select count(*) from public.restaurant_tables;   -- 5
select count(*) from public.menu_items;          -- 16
select count(*) from public.qr_codes where active; -- 5
select tablename, rowsecurity from pg_tables where schemaname = 'public' and rowsecurity = false; -- 0 rows
```

## Notes

- `seed.sql` is idempotent and uses fixed UUIDs (restaurant `11111111-1111-4111-8111-111111111111`).
- QR tokens are generated with `gen_random_uuid()` (32 hex chars) — no extension required.
- The schema adds `orders` and `order_items` to the `supabase_realtime` publication for live admin updates.
- The same SQL is exercised by `tests/schema.test.js` on an in-process PostgreSQL (PGlite), including the order flow and RLS policies.
