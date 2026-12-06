# Project: PhotoFlow — Self-Hosted Photography CRM & Production Planner

## 1. Core Concept & Constraints
A personal, self-hosted web application (PWA, Mobile-First) for a freelance photographer combining a lightweight CRM, shoot production planner (Call Sheets, Gear Checklists, Contractors), financial margin tracking, smart photo proofing, and Telegram bot automation.

### Strict Anti-Requirements (DO NOT IMPLEMENT)
- NO raw file storage (`.CR3`, `.NEF`, `.ARW`, heavy videos). Proofing uses lightweight compressed JPEGs only.
- NO integrated payment gateways (Stripe/PayPal). Payments are tracked manually + PDF invoices with SEPA QR codes.
- NO internal chat system. Communication stays in Telegram/WhatsApp/Email via Magic Links.
- NO social network, marketplace, or multi-tenant SaaS billing. Single-admin system + guest access via unique URL tokens (Magic Links).

## 2. Tech Stack
- **Framework:** Next.js 15+ (App Router, TypeScript, Server Actions)
- **UI:** Tailwind CSS + shadcn/ui + Lucide icons (Mobile-First responsive, PWA-ready)
- **Database:** PostgreSQL + Prisma ORM
- **Auth:** Single Admin Auth (Credentials / JWT HTTP-only cookie or NextAuth/Auth.js). Guests (clients/contractors) access specific pages via unguessable `accessToken` UUIDs without login.
- **PDF Generation:** `@react-pdf/renderer` or Puppeteer (for Invoices & Model Releases)
- **Telegram Bot:** `grammY` (Node.js/TypeScript) running as a separate service in Docker Compose, sharing the same Prisma DB or communicating via internal API.
- **Deployment:** Docker Compose (`app`, `postgres`, `bot`, reverse proxy ready).

## 3. Core Modules & Phased Roadmap

### Phase 1: MVP (CRM + Shoots + Finances)
- Admin Login.
- **CRM:** Clients directory (B2C Individual & B2B Company with billing address, private notes, LTV). Kanban board for Leads (`NEW` -> `PRICE_SENT` -> `SCHEDULING` -> `AWAITING_DEPOSIT` -> `BOOKED` -> `COMPLETED` / `LOST`). Converting a Lead to `BOOKED` creates a Shoot.
- **Shoots & Calendar:** Shoot detail page, monthly/list calendar view, Post-production status (`SHOT` -> `SELECTING` -> `EDITING` -> `DELIVERED`) with delivery deadline.
- **Finances:** Multi-currency (`EUR`, `UAH`, `USD`). Shoot price, deposit, balance. Project expenses (contractor fees, studio rent, travel). Automatic Net Profit calculation + Dashboard stats + CSV export.

### Phase 2: Production & Telegram Bot
- **Magic Links (No Login):**
  - Client View (`/s/client/[token]`): Date, time, Google Maps link, client notes, delivery status.
  - Contractor View (`/s/crew/[token]`): Role, personal call time, crew notes, other crew contacts, "Confirm Attendance" button.
- **Gear Checklists:** Reusable gear presets (e.g., "Mobile Studio", "Reportage") assignable to shoots with checkable items.
- **References / Shot List:** Upload reference images or links, mark as "Shot" on set.
- **Telegram Admin Bot:**
  - Instant alerts: Contractor confirmed attendance, client finished photo selection, morning digest (08:00), delivery deadlines (2 days before).
  - Voice/Text Quick Add: Admin sends voice/text (e.g., "Friday 14:00 portrait with Olena in Cologne, 300 EUR") -> LLM parses to JSON -> Bot creates draft Shoot and asks Admin to confirm via inline button.

### Phase 3: Proofing & PDF Documents
- **Smart Proofing:** Upload lightweight JPEG previews (max 1500px). Client opens Magic Link, marks favorites (`¦`) and leaves comments. Admin gets a one-click copyable filename string (e.g., `IMG_4120, IMG_4125`) for Lightroom/Total Commander filtering.
- **PDF Generators:**
  - Model Release: Canvas signature on mobile screen -> generates & attaches PDF.
  - Invoice (Rechnung): Generates PDF with admin's business details, Kleinunternehmerregelung (§ 19 UStG) toggle, invoice numbering, and EPC/SEPA QR code.

### Phase 4: Polish & Integrations
- PWA Manifest + Service Worker + Web Push notifications.
- Private `.ics` (iCal) calendar feed for Google/Apple Calendar sync.
- Public Webhook endpoint (`POST /api/webhooks/leads`) to receive inquiries from external website.

## 4. Coding Standards
- Keep components modular and clean.
- Use Server Actions for mutations, validate all inputs with `zod`.
- Support i18n readiness (default UI language: Ukrainian, with easy dictionary structure for DE/EN).