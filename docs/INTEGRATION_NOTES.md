# kbc_academy2 → KBC_website-master integration notes

## 1. Setup commands
```bash
unzip KBC_website-master_integrated.zip && cd KBC_website-master
cp .env.example .env              # or copy the .env from your kbc_academy2 project
#   edit .env: DATABASE_URL, JWT_SECRET (openssl rand -base64 48), ADMIN_PASSWORD,
#   PAYMENT_MODE (razorpay + keys, or mock for local testing), OTP providers
npm install
npx prisma generate
npm run db:setup                  # = prisma migrate deploy + node --env-file=.env scripts/setup.mjs
npm run dev                       # http://localhost:3000
```
Database cases for `prisma migrate deploy`:
* **Fresh database** – applies both migrations.
* **Database already created by kbc_academy2's migrations** – the init migration is byte-identical, so only the small `users_updated_at_default` migration is applied.
* **Existing tables but no `_prisma_migrations` table** – run once:
  `npx prisma migrate resolve --applied 20261127024219_init` and then `npx prisma migrate deploy`.

Expected `npm run dev` output:
```
  ▲ Next.js 14.2.15
  - Local:        http://localhost:3000
  - Environments: .env

 ✓ Starting...
 ✓ Ready in ~1.5s
```
With `OTP_*_PROVIDER=console`, OTPs print in this terminal as `[OTP · sms · <number>] 123456 is your KBC Saloon Academy verification code…`.

## 2. Routes
| URL | Signed out | Signed in |
|---|---|---|
| `/admin` (and every `/admin/*`) | Admin Login screen (URL unchanged) | Existing Admin Portal. Students get the Admin Login screen. |
| `/student` | Student Login screen (URL unchanged) | Student Dashboard with the student's real enrolments |
| `/login` | Student Login screen | – |
| `/activate` | OTP account activation | – |

Admin APIs return 401 without a session and 403 for a student session.

## 3. Prisma reconciliation
* Both schemas were identical in models, enums, fields, relations and indexes (11 models, 4 enums).
* Fix 1: `datasource.url` removed from `schema.prisma` (invalid in Prisma 7; the URL is in `prisma.config.ts`).
* Fix 2: both schemas declare `users.updatedAt @default(now())` but the original init migration had no DB default → new migration `20261128000000_users_updated_at_default` (`SET DEFAULT`, no data touched).
* The app reads/writes through `pg` (as kbc_academy2 does), not Prisma Client; Prisma owns schema and migrations.

## 4. Other fixes in the base project
* `package-lock.json`: `@alloc/quick-lru` pointed at the lucide-react tarball (npm integrity error) – corrected.
* `src/app/layout.tsx`: removed an unused `@ts-expect-error` that fails type-checking.

## 5. Notes
* `PAYMENT_MODE=mock` is kbc_academy2's local test mode; it is refused in production unless `ALLOW_MOCK_PAYMENTS=true`. Use `razorpay` for real payments.
* Public course pages still list the base project's static courses (IDs 1–4); checkout reads price/course from the database, so DB course IDs must match (they do after `npm run db:setup` on a fresh DB).
* Video playback (`/watch`), live classes and admin course/live management were not part of the seven modules and are unchanged.

## 6. New files
* `.env.example`
* `docs/ENROLLMENT_AUTH_GUIDE.md`
* `prisma/migrations/20261127024219_init/migration.sql`
* `prisma/migrations/20261128000000_users_updated_at_default/migration.sql`
* `prisma/migrations/migration_lock.toml`
* `scripts/setup.mjs`
* `src/app/(site)/activate/page.tsx`
* `src/app/admin/login/page.tsx`
* `src/app/api/admin/enrollments/[id]/mark-paid/route.ts`
* `src/app/api/admin/students/[id]/resend-activation/route.ts`
* `src/app/api/admin/students/[id]/reset-device/route.ts`
* `src/app/api/admin/students/[id]/route.ts`
* `src/app/api/admin/students/route.ts`
* `src/app/api/auth/activation/complete/route.ts`
* `src/app/api/auth/activation/request/route.ts`
* `src/app/api/auth/activation/verify/route.ts`
* `src/app/api/auth/login/route.ts`
* `src/app/api/auth/logout/route.ts`
* `src/app/api/enroll/checkout/route.ts`
* `src/app/api/enroll/confirm/route.ts`
* `src/app/api/enroll/fail/route.ts`
* `src/app/api/enroll/webhook/route.ts`
* `src/components/Student/StudentDashboard.tsx`
* `src/components/auth/AdminLoginForm.tsx`
* `src/components/auth/StudentLoginForm.tsx`
* `src/components/ui/Notice.tsx`
* `src/lib/admin-guard.ts`
* `src/lib/api.ts`
* `src/lib/auth.ts`
* `src/lib/client.ts`
* `src/lib/db.ts`
* `src/lib/queries.ts`
* `src/lib/schemas.ts`
* `src/modules/auth/accounts.ts`
* `src/modules/auth/activation.ts`
* `src/modules/auth/contact.ts`
* `src/modules/auth/delivery.ts`
* `src/modules/auth/index.ts`
* `src/modules/auth/otp.ts`
* `src/modules/auth/schemas.ts`
* `src/modules/enrollment/index.ts`
* `src/modules/enrollment/payments.ts`
* `src/modules/enrollment/schemas.ts`
* `src/modules/enrollment/service.ts`

## 7. Modified files
* `package-lock.json` – lockfile fix.
* `prisma/schema.prisma` – unified schema (datasource url removed).
* `src/app/layout.tsx` – removed unused ts-expect-error.
* `src/app/(site)/layout.tsx` – reads the session so the navbar shows student navigation only for a signed-in student.
* `src/app/(site)/login/page.tsx` – now the kbc_academy2 Student Login.
* `src/app/(site)/student/page.tsx` – Student Login when signed out, dashboard with real data when signed in.
* `src/app/admin/layout.tsx` – admin gate (Admin Login for non-admins).
* `src/app/admin/students/page.tsx` – database-backed students page from kbc_academy2.
* `src/components/AdminSidebar.tsx` – Logout now ends the session.
* `src/components/EnrollButton.tsx` – kbc_academy2 enrolment + payment flow (keeps `label`/`className` props).
* `src/components/Navbar.tsx` – session-aware student navigation; real Log out.
* `src/components/admin/StudentManager.tsx` – kbc_academy2 admin enrolment UI.
* `src/components/sidebar.tsx` – "My Courses" count from real enrolments.

## 8. Removed files
None.
