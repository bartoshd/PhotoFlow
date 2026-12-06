# PhotoFlow — Developer Handoff (`HANDOFF.md`)

**Date:** 2026-12-05  
**Current Scope:** Phase 1 (MVP) implemented in Next.js 15.5.29 (App Router, TypeScript, Tailwind CSS v4, shadcn/ui, Zod, Prisma 6.19.3).

---

## 1. Implemented & Verified Features (vs `spec.md`)

### Implemented (Phase 1 MVP)
- **Single-Admin Auth:** Password login (`/login`) verified against `ADMIN_PASSWORD`, signed HMAC-SHA256 HTTP-only cookie (`photoflow_session`), `src/middleware.ts` route protection, and `requireAdminSession()` guard in all Server Actions and API routes.
- **Responsive Mobile-First Shell & i18n:** Fixed desktop sidebar + mobile top header & bottom navigation bar (`src/components/layout/app-shell.tsx`). All UI copy is centralized in `src/lib/i18n/uk.ts` (Ukrainian default, dictionary ready for DE/EN).
- **Дашборд (`/`):** Current-month Revenue, Expenses, and Net Profit grouped by currency (`EUR`, `UAH`, `USD`), active leads count, upcoming shoots list, post-production delivery deadlines (with overdue/urgent badges), and CSV export buttons.
- **Ліди / CRM Kanban (`/leads`):** 7-stage Kanban board (`NEW` → `PRICE_SENT` → `SCHEDULING` → `AWAITING_DEPOSIT` → `BOOKED` → `COMPLETED` / `LOST`) with desktop drag-and-drop, mobile stage tabs + status selector, lead CRUD, inline client creation, and transactional **Convert to Shoot** (`convertLeadToShootAction`).
- **Клієнти (`/clients`, `/clients/[id]`):** Searchable/filterable B2C (`INDIVIDUAL`) and B2B (`COMPANY` with `companyName` & `billingAddress`) directory, client CRUD, per-currency LTV calculation, and shoot/lead history.
- **Зйомки та фінанси (`/shoots`, `/shoots/[id]`):** Monthly calendar grid (desktop) / agenda (mobile) + list view with status filter, shoot CRUD, post-production status stepper (`PLANNED` → `SHOT` → `SELECTING` → `EDITING` → `DELIVERED` / `CANCELLED`), project expenses CRUD (`Expense`), and automatic balance / Net Profit calculation.
- **CSV Export (`/api/export/csv`):** UTF-8 BOM CSV download supporting `?scope=combined|shoots|expenses`.

### Verification Status
- **Passed (build/static):** `npx prisma validate`, `npx prisma generate`, `npm run typecheck` (`tsc --noEmit`), `npm run lint` (`next lint`), and `npm run build` (`next build`, standalone output).
- **Not yet tested at runtime:** Live PostgreSQL connection, `prisma migrate deploy`, and end-to-end UI/DB CRUD flows (Docker and PostgreSQL were not installed on the authoring Windows machine).

---

## 2. Commands to Run Locally

### Option A: Docker Compose (PostgreSQL 16 + App)
```bash
cp .env.example .env
# Edit .env and set strong POSTGRES_PASSWORD, ADMIN_PASSWORD, SESSION_SECRET
docker compose up -d --build
```
- App runs on `http://localhost:3000`; `docker-entrypoint.sh` automatically runs `node ./node_modules/prisma/build/index.js migrate deploy` before starting `node server.js`.
- PostgreSQL 16 is exposed on `localhost:5432`.

### Option B: Local Node.js Dev (with external/local PostgreSQL)
```bash
npm install
npx prisma generate          # Required if npm skips postinstall scripts
npx prisma migrate deploy    # Or: npx prisma db push
npm run dev                  # http://localhost:3000 (Turbopack)
```

### Checks
```bash
npm run typecheck
npm run lint
npm run build
```

---

## 3. Folder Structure & Key Files

```text
prisma/
  schema.prisma                           # Full DB schema (Phase 1-4 models)
  migrations/0001_init/migration.sql      # Initial SQL migration generated from schema.prisma
src/
  middleware.ts                           # Auth gate protecting all app & /api routes except /login
  app/
    layout.tsx                            # Root HTML layout (lang="uk", Inter font)
    globals.css                           # Tailwind v4 + shadcn/ui CSS variables
    login/page.tsx                        # Admin login page
    (app)/
      layout.tsx                          # Authenticated app shell wrapper
      page.tsx                            # Dashboard (KPIs, upcoming shoots, deadlines, CSV export)
      leads/page.tsx                      # CRM Kanban server page
      clients/page.tsx                    # Clients directory
      clients/[id]/page.tsx               # Client detail + LTV + shoot history
      shoots/page.tsx                     # Shoots calendar + list view
      shoots/[id]/page.tsx                # Shoot detail + post-prod stepper + finances/expenses
    actions/
      auth.ts                             # loginAction, logoutAction
      clients.ts                          # createClientAction, updateClientAction, deleteClientAction
      leads.ts                            # Lead CRUD, updateLeadStatusAction, convertLeadToShootAction
      shoots.ts                           # Shoot & Expense CRUD, updateShootStatusAction
    api/
      export/csv/route.ts                 # Authenticated CSV export endpoint (?scope=combined|shoots|expenses)
  components/
    auth/login-form.tsx                   # Login form UI
    layout/app-shell.tsx                  # Desktop sidebar + mobile bottom nav
    clients/*                             # ClientFormDialog, ClientsDirectory, DeleteClientButton
    leads/*                               # LeadsKanban, LeadFormDialog, ConvertToShootDialog
    shoots/*                              # ShootsWorkspace, ShootFormDialog, ShootStatusStepper, ShootFinancesPanel
    shared/*                              # ExportCsvButton, LeadStatusBadge, ShootStatusBadge
    ui/*                                  # shadcn/ui primitives (button, card, dialog, input, select, etc.)
  lib/
    db.ts                                 # PrismaClient singleton
    auth.ts                               # Edge-compatible Web Crypto HMAC session tokens & password check
    server-auth.ts                        # isAuthenticatedAdmin(), requireAdminSession()
    validations.ts                        # All Zod schemas & ActionResult<T>
    utils.ts                              # cn(), formatMoney(), UK date formatters
    i18n/{index.ts,uk.ts}                 # Dictionary loader & Ukrainian translations
docker-compose.yml                        # postgres:16-alpine + app service
Dockerfile                                # Multi-stage standalone Next.js + Prisma runner
docker-entrypoint.sh                      # Runs prisma migrate deploy then node server.js
.env.example                              # Required env vars template
```

---

## 4. Known Quirks, Bugs & Pending Work

1. **Git State (Uncommitted):** `git init -b main` and `git add .` were executed, leaving Phase 1 files staged. No commit was created yet because global `git config` lacks `user.name` and `user.email`, and no remote origin is configured.
2. **Untested Against Live DB:** Because Postgres/Docker were unavailable in the authoring environment, `0001_init/migration.sql` and all Prisma queries have only been validated statically (`prisma validate`, `tsc`, `next build`), not executed against PostgreSQL 16.
3. **Auth Cookie over HTTP vs HTTPS:** `COOKIE_SECURE` defaults to `false` in `.env.example` so `http://localhost:3000` works in Docker Compose. Set `COOKIE_SECURE=true` in `.env` behind an HTTPS reverse proxy.
4. **Multi-Currency Aggregation:** Dashboard and Shoot finances aggregate `EUR`, `UAH`, and `USD` separately without FX conversion. On a Shoot detail page, expenses in a currency different from `shoot.currency` are excluded from `netProfit` (a warning note is shown).
5. **Client Deletion Constraint:** `Shoot.client` uses Prisma default restrict behavior; `deleteClientAction` blocks deleting clients who have shoots and returns a Ukrainian validation message.
6. **npm 11 Postinstall Scripts:** Under npm 11+, `@prisma/client` / `@prisma/engines` install scripts may be skipped without `allowScripts` — run `npx prisma generate` explicitly if needed.
7. **Out-of-Scope / Remaining `spec.md` Phases:**
   - Phase 2: Magic Links (`/s/client/[token]`, `/s/crew/[token]`), Contractor management UI, Gear Checklists (`GearPreset`, `ShootGearItem`), References (`ShootReference`), Telegram Admin Bot (`grammY`).
   - Phase 3: Smart Proofing (`ProofingImage`), PDF Generators (Model Release & SEPA QR Invoice).
   - Phase 4: PWA manifest/Service Worker/Web Push, `.ics` calendar feed, `POST /api/webhooks/leads`.
