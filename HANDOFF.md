# PhotoFlow — Developer Handoff (`HANDOFF.md`)

**Date:** 2026-12-11  
**Current Scope:** Phases 1–4 fully implemented (including Telegram Admin Bot). Stack: Next.js 15.5.29 (App Router, TypeScript `strict`), Tailwind CSS v4, shadcn/ui, Zod, Prisma 6.19.3, ExcelJS, `pdf-lib` + `qrcode`, self-hosted Ukrainian `Fixel` + `IBM Plex Mono` typography.

---

## 1. Implemented Features (vs `spec.md`)

### Phase 1 (MVP)
- **Single-Admin Auth:** `/login` password check (`ADMIN_PASSWORD`), HMAC-SHA256 HTTP-only cookie (`photoflow_session`), `src/middleware.ts` route gate, and `requireAdminSession()` / `isAuthenticatedAdmin()` checks in every Server Action and protected API route.
- **Responsive Mobile-First Shell & i18n:** Fixed desktop sidebar (7 links) + mobile bottom bar + "Більше" mobile drawer (`src/components/layout/app-shell.tsx`), PWA (`manifest.ts`, `icon.tsx`, `apple-icon.tsx`), `loading.tsx`, and `error.tsx`. All UI copy in `src/lib/i18n/uk.ts` with `Fixel Display` + `Fixel Text` + `IBM Plex Mono`.
- **Дашборд (`/`):** Monthly revenue, project/general expenses + crew fees, Net Profit per currency (`EUR`, `UAH`, `USD`), active leads, upcoming shoots, delivery deadlines, CSV export.
- **Ліди / CRM Kanban (`/leads`):** 7-stage Kanban board with desktop drag-and-drop, mobile stage tabs, CRUD, inline client creation, and **Convert to Shoot**.
- **Клієнти (`/clients`, `/clients/[id]`):** B2C/B2B directory, search/filter, LTV, shoot history, plus **Excel (`.xlsx` / `.csv`) Export, Template, and Dry-Run Validated Import** (`/api/export/clients`, `src/app/actions/client-import.ts`).
- **Зйомки та Календар (`/shoots`, `/shoots/[id]`):** Monthly calendar (with quick-add `+` per day) + list view, post-production pipeline stepper, CSV export.

### Phase 2 (Production, excluding Telegram Bot)
- **Magic Links (`/s/client/[token]`, `/s/crew/[token]`):** Client Call Sheet + status timeline + Proofing + Model Release signature; Contractor Call Sheet + personal Call Time + crew contacts + **Confirm Attendance** (`confirmCrewAttendanceAction`).
- **Команда (`/contractors`):** Contractors directory + Shoot crew assignment (`fee`, `callTime`, `isPaid`, confirmation status, copyable crew link).
- **Список техніки (`/gear`):** Full equipment inventory (`GearItem`: category, serial number, purchase price, notes) + reusable packing `GearPreset`s + quick apply to upcoming shoots + per-shoot `ShootGearItem` checklists.
- **Референси / Shot List:** URL or client-compressed JPEG references with category & "Відзнято" toggle.

### Phase 3 & Phase 4 (Finances, Proofing, PDFs, Integrations)
- **Фінанси (`/finances`):** Period switcher (`YYYY-MM` / All), studio/general expenses (`Expense` with `shootId = null`), crew fees integrated into Net Profit, and Studio Settings modal (IBAN, BIC, address, taxId, § 19 UStG, invoice counter, webhook secret).
- **Smart Proofing:** Batch JPEG preview upload (client-resized up to 1400px), client `❤️` + comments on `/s/client/[token]`, 1-click **Copy for Lightroom** (`IMG_4120, IMG_4125`).
- **PDF Generators (`src/lib/pdf.ts`):**
  - `GET /api/shoots/[id]/invoice` — Invoice (Rechnung) with embedded Fixel TTF, § 19 UStG notice, auto-numbered `INV-YYYY-XXXX`, and **EPC/SEPA QR code**.
  - `GET /api/shoots/[id]/model-release` + Canvas signature pad (`ModelReleasePad` on `/s/client/[token]` & `/shoots/[id]`).
- **Integrations & Telegram Admin Bot:**
  - Private `.ics` Google/Apple Calendar feed (`GET /api/calendar/[token].ics`).
  - Public Lead Webhook (`POST /api/webhooks/leads` via `Bearer <WEBHOOK_SECRET>` or `x-webhook-secret`).
  - **Telegram Admin Bot (`src/lib/telegram.ts`, `/api/telegram/webhook`, `/api/telegram/register`, `/api/cron/telegram-digest`):** Shared-group & Forum Topic safe (`TELEGRAM_CHAT_ID`, optional `TELEGRAM_THREAD_ID`, optional `TELEGRAM_ADMIN_IDS`, `X-Telegram-Bot-Api-Secret-Token`). Supports instant alerts (crew confirmed, proofing update, model release signed, new lead), configurable daily digest & pre-shoot reminders (in Studio Settings UI + `/digest` & `/remind` commands, triggered every 15m via `.github/workflows/telegram-scheduler.yml` + daily fallback `vercel.json`), commands (`/today`, `/deadlines`, `/leads`, `/shoot`, `/digest`, `/remind`, `/chatid`), and Quick-Add draft confirmation buttons.

---

## 2. Commands to Run Locally

```bash
# Local dev
npm install
npx prisma generate
npx prisma migrate deploy
npm run dev

# Verification
npm run typecheck
npm run lint
npm run build

# Docker Compose (PostgreSQL 16 + Next.js)
docker compose up -d --build
```

Vercel Build Command: `npx prisma generate && npx prisma migrate deploy && next build`.

---

## 3. Pending / Notes
- **External Object Storage (Vercel Blob / S3):** Proofing & reference images currently compress client-side to lightweight JPEGs (`data:image/jpeg`) in Postgres when no external URL is pasted; if scaling to large galleries (100+ photos per shoot), add Vercel Blob (`BLOB_READ_WRITE_TOKEN`).
- **Telegram Voice Transcription:** Text-based Quick-Add (`/shoot <text>` + optional `GEMINI_API_KEY`) is active; voice messages can be transcribed via Telegram/external speech-to-text before forwarding or extended cleanly in `/api/telegram/webhook`.
