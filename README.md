# KBC Saloon Academy

Online beauty & makeover classes by Kavyas Beauty Centre — Next.js 14 (App Router) + Prisma/PostgreSQL + Tailwind CSS.

The app serves three portals from one codebase:

| Portal | URLs | Who uses it |
| --- | --- | --- |
| **Visitor** | `/`, `/courses`, `/courses/[id]`, `/verify/[token]` | Public site, course browsing, enrolment/checkout |
| **Student** | `/login`, `/activate`, `/student`, `/student/certificates`, `/learn/[courseId]`, `/watch/[id]`, `/live`, `/certificate-preview` | Signed-in learners |
| **Admin** | `/admin/**` | Owner / staff |

## Folder structure

```
src/
├── app/                  # Next.js ROUTING LAYER ONLY — thin files that re-export from src/portals
│   ├── layout.tsx        #   root layout (html/body, global CSS, metadata)
│   ├── (site)/ …         #   visitor + student URLs
│   ├── admin/ …          #   admin URLs
│   └── api/ …            #   every API URL
│
├── portals/
│   ├── admin/
│   │   ├── components/   # admin UI (layout/, courses/, auth/AdminLoginForm, …)
│   │   ├── pages/        # admin pages + layout (real implementation of /admin/**)
│   │   ├── api/          # /api/admin/** handlers + /api/webhooks/bunny
│   │   ├── services/     # admin-guard, course validation, bunny webhook auth
│   │   ├── hooks/        # useProcessingVideoPoller
│   │   └── styles/       # dashboard.module.css
│   │
│   ├── student/
│   │   ├── components/   # dashboard, sidebar, learning/, certificates/, auth/ (login + activate forms)
│   │   ├── pages/        # dashboard, certificates, learn, watch, login, activate, live, certificate-preview
│   │   ├── api/          # /api/student/**, /api/learning/**
│   │   └── services/     # certificates (issue / PDF / download), queries
│   │
│   └── visitor/
│       ├── components/   # Navbar, Footer, home sections, course browser/card/detail, EnrollButton, chatbot
│       ├── pages/        # layout (navbar + footer shell), home, courses, verify
│       └── api/          # /api/chat, /api/courses/**, /api/enroll/**, /api/certificates/verify
│
├── shared/               # used by more than one portal — never duplicated
│   ├── components/       # ui/ (Notice, Modal), ThemeProvider/Toggle, LiveList, KBCIntro, GoldenParticleCursor
│   ├── services/         # auth (session/JWT), db (pg), prisma client, bunny, access, admin-role, learning/ (progression, access boundary)
│   ├── modules/          # auth (OTP, activation, accounts, admins) and enrollment (checkout, payments)
│   ├── utils/            # api helpers (route/ok/HttpError), client fetch helper, zod schemas, videoDuration
│   ├── api/auth/         # /api/auth/** (login, logout, me, activation)
│   ├── live-room/        # LiveKit live-class room (/live/[publicId]) + its APIs — used by admins and students
│   ├── data/             # mock data
│   └── styles/           # globals.css, kbc-theme.css
│
└── generated/prisma/     # Prisma client (output path set in prisma/schema.prisma)
prisma/  public/  scripts/  tests/  docs/
```

### How routing still works
Next.js only recognises routes inside `src/app`, so every route file there is a one-line re-export, e.g.

```ts
// src/app/admin/courses/page.tsx
export { default } from "@/portals/admin/pages/courses/page";
export const dynamic = "force-dynamic";   // segment config must stay literal in the route file
```

All URLs, HTTP methods and route settings are exactly the same as before the restructure.
To add a new page, put the implementation in the right portal and add a one-line entry in `src/app`.

### Import rules
* `@/portals/<portal>/…` may import from `@/shared/…` and from its **own** portal.
* Portals must not import from each other. If two portals need the same code, move it to `src/shared`.

## Local development

```bash
cp .env.example .env        # fill in values
npm install
npm run db:setup            # prisma db push && prisma generate
npm run admin:create        # create the first admin (uses ADMIN_* from .env)
npm run dev                 # http://localhost:3000
```

## Production deployment checklist

1. Set every variable from `.env.example` in the host's environment settings (never commit `.env`).
   * `JWT_SECRET`: long random string.
   * `PAYMENT_MODE=razorpay` with the Razorpay keys (mock mode is blocked in production unless `ALLOW_MOCK_PAYMENTS=true`).
   * `OTP_SMS_PROVIDER=twilio` / `OTP_EMAIL_PROVIDER=resend` with their keys (`console` only prints OTPs in the server log).
2. Prepare the database (see `prisma/MIGRATION_REMEDIATION.md`):
   * **Brand-new empty database:** run `prisma/bootstrap_clean_db.sql` or `npx prisma db push`. Do **not** use `migrate deploy` on an empty database — the first migration contains an accidental PowerShell line and omits `Lesson.pendingVideoId`.
   * **Existing database already tracked by Prisma Migrate:** `npx prisma migrate deploy`.
3. Build on the **same OS as production**: `npm ci && npm run build:prod`
   (`prisma generate && next build`). The committed `src/generated/prisma` was generated on Windows; it must be regenerated on the Linux build machine, otherwise database calls fail with *“could not locate the Query Engine”*.
4. Start: `npm run start`.
5. Webhooks to configure: Razorpay → `/api/enroll/webhook`, Bunny Stream → `/api/webhooks/bunny`.
6. `public/uploads/` holds admin-uploaded course images; on hosts with an ephemeral filesystem, mount persistent storage for it.

## Useful scripts

| Command | What it does |
| --- | --- |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run lint` | ESLint (note: build skips lint, see `next.config.js`) |
| `npm run test:unit` | Bunny / publish-validation unit tests (no DB needed) |
| `npm run build:prod` | `prisma generate` + `next build` |
