# PhotoFlow — Project Context & Handoff (`HANDOFF.md`)

**Updated:** 2026-12-15  
**Latest Commit:** `b0350a2` (branches: `claude-continuation` & `main` synced)  
**Production URL:** `https://photoflow-xi.vercel.app` (Vercel project `photoflow`, `prj_T6rqODERLs4HTc8gU7bpgBuSoQyv`)  
**Stack:** Next.js 15.5.29 (App Router, TypeScript `strict`), Tailwind CSS v4, shadcn/ui, Zod, Prisma 6.19.3 (PostgreSQL / Neon), ExcelJS, `pdf-lib` + `qrcode`, Cloudflare R2 (`@aws-sdk/client-s3`), self-hosted `Fixel` + `IBM Plex Mono` typography.

---

## 1. Architecture & Multi-Tenant SaaS Overview
- **Multi-Tenant Isolation:** Every business entity (`Client`, `Lead`, `Shoot`, `Contractor`, `GearItem`, `GearPreset`, `ServicePackage`, `Quote`, `GiftCertificate`, `AlbumProject`, `StudioSettings`, etc.) is scoped by `studioId`.
- **Auth & Roles (`src/lib/server-auth.ts`, `src/middleware.ts`):**
  - Studio login at `/login` (email + password, or SuperAdmin master password without leaking SuperAdmin branding on the login screen).
  - Self-registration at `/register` creates a `PENDING` studio; SuperAdmin approves/suspends studios at `/superadmin`.
  - HMAC-SHA256 HTTP-only cookie (`photoflow_session`), `requireAdminSession()` / `getAdminSession()`.
- **Public Unauthenticated Routes (allowed in `src/middleware.ts`):**
  - `/s/studio/[slug]` — Trilingual (`UA / DE / EN`) Link-in-Bio Studio Card + Toggleable Availability Calendar + Blocked Dates + Embedded Booking Brief + DSGVO/Impressum footer.
  - `/s/brief` — Standalone trilingual shooting brief form (`POST /api/briefs`).
  - `/s/certificate/[id]` — Public Gift Certificate showcase (BrandBook v2.0 Quiet Luxury, `UA / DE / EN`, QR code, public PDF download `/api/certificates/public/[id]/pdf`, and `Shooting anfragen` pre-filled booking flow).
  - `/s/client/[token]` — Client Magic Portal (Call Sheet, status stepper, Model Release signature, Smart Proofing).
  - `/s/crew/[token]` — Contractor Call Sheet & Attendance confirmation.
  - `/s/gallery/[token]` — Luxury 3D/Parallax Masonry Proofing Gallery (Drive / Cloudflare R2, chronological sorting, `Retouch / Print / Photobook / optional Delete` tags, DB-persisted comments, optional ZIP/Drive download toggle).
  - `/s/quote/[token]` — Interactive Offer/Quote page with accept/decline & addons (`POST /api/quotes/[token]/respond`).
  - `/s/album/[token]` & `/s/album/s/[studentToken]` — Graduation Albums parent & group voting portal.

---

## 2. Implemented Modules & Recent Features
1. **BrandBook v2.0 (Quiet Luxury, WCAG 2.2 AA / BFSG):**
   - Reference brief: `D:\MegaBartoshD\BartoshPhotography\BrandBook\Bartosh_Brand_Brief_for_AI.md`.
   - Tokens: `#FAF8F5` (`surface`), `#FFFFFF` (`surface-raised`), `#F3E6DA` (`sand`), `#171310` (`cinemaDark`), `#1F1A17` (`ink` / `cta-bg`), `#6B625B` (`ink-muted`), `#E6E0D9` (`line`), `#A84300` (`art-orange-text`), `#FF6600` (`art-orange` spark **only** for `1–2px` lines, viewfinder corner ticks, and logo `ART`).
   - Official assets in `public/brand/`: `bartosh-film-logo_light-bg.png`, `bartosh-film-logo_dark-bg.png`, `bartosh-logo_light-bg.png`, `bartosh-logo_dark-bg.png`, plus `.svg` variants.
2. **CRM & Client Management (`/leads`, `/clients`, `/clients/[id]`):**
   - 7-stage Kanban board with drag-and-drop & Convert to Shoot.
   - Client Drawer (`src/components/clients/client-drawer.tsx`) + Profile (`/clients/[id]`): social quick links (incl. Facebook), IG/FB avatar fetcher, **Merge / Deduplicate Clients (`mergeClientsAction`)**, **Delete Client (`deleteClientAction`)**, Birthdays & Follow-ups, Dashboard **"Написати сьогодні"** widget, trilingual birthday template, Excel `.xlsx`/`.csv` import & export, Google Sheets sync.
3. **Shoots, Gear & Field Production (`/shoots`, `/shoots/[id]`, `/gear`, `/contractors`):**
   - Calendar + List views, Golden Hour & weather (`/api/weather`), Saved Locations, Gear Progress Ring, Dynamic Delivery Deadlines (`deadlineDaysOffset`), Temporary `"Новий клієнт"` (from Telegram) reassignment hint, Shoot Extras, Client-compensated expenses, TFP mode, PWA Offline Field Pack (`/api/offline-pack`).
   - Full gear inventory + `GearPreset` packing checklists + same-day gear conflict detection.
4. **Offers, Packages & Invoices (`/offers`, `/finances`):**
   - Trilingual (`UA / DE / EN`) `ServicePackage` (`nameDe`, `nameEn`, `descriptionDe`, `descriptionEn`, `deliverablesDe`, `deliverablesEn`) — migration `0020_package_translations`.
   - German (`Rechnung` with SEPA/EPC QR & § 19 UStG) and Ukrainian (Monobank/PrivatBank IBAN) invoices (`/api/shoots/[id]/invoice`).
   - FOP Group 2/3 & Kleinunternehmer § 19 UStG revenue trackers.
   - **Gift Certificates (`/finances` → `Сертифікати`):**
     - A5 Landscape Luxury PDF (`src/lib/pdf.ts` -> `generateGiftCertificatePdf`) with `#171310` dark spine, `bartosh-film-logo_dark-bg.png`, `#F3E6DA` sand band, and **QR code** linking to `/s/certificate/[id]`.
     - Clicking **«Shooting anfragen» / «Записатися на зйомку»** opens `/s/studio/[slug]?lang=...&cert=<id>#booking`, pre-fills the brief, and on submit (`POST /api/briefs`) automatically creates/updates the `Client`, creates a `BOOKED` `Lead`, creates a `PLANNED` `Shoot`, and marks `cert.redeemedShootId`.
5. **Telegram Admin Bot (`/api/telegram/webhook`, `/api/cron/telegram-digest`):**
   - Shared group + Forum Topic (`TELEGRAM_THREAD_ID`) isolated, configurable quiet hours, digest/reminder lead times in `/settings`, `/lead` & `/shoot` quick creation.

---

## 3. Commands & Deployment Notes
```bash
# Local dev & checks
npm install
npx prisma generate
npx tsc --noEmit
npm run lint
npm run build
```

- **CRITICAL Vercel Build Rule:** Vercel Project Settings override the build command to:
  `npx prisma generate && DATABASE_URL="${DATABASE_URL_UNPOOLED:-$DATABASE_URL}" PRISMA_SCHEMA_DISABLE_ADVISORY_LOCK=true npx prisma migrate deploy && next build`
  Therefore, **any** `prisma/schema.prisma` change MUST have a corresponding SQL migration folder in `prisma/migrations/<NNNN>_<name>/migration.sql` (using `IF NOT EXISTS` where appropriate) so `prisma migrate deploy` applies it to Neon Postgres on deploy!
- **Git Branches:** Work is committed on `claude-continuation` and pushed to both `origin/claude-continuation` and `origin/main` (`git push origin claude-continuation:main`).
