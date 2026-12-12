# PhotoFlow CRM 2.0, Multi-Source Import & 2-Way Google Sheets Bridge — Design Spec

**Date:** 2026-12-11  
**Approach:** Google Apps Script 2-Way Bridge + Multi-source Importer (`.vcf`, IG/TG text, flexible Excel/CSV) + CRM 2.0 Pipeline & Client 360° + Dark Mode & `Ctrl+K` Command Palette.

## 1. Data Model (`prisma/schema.prisma`)
- `Client`: add `tags String[] @default([])`, `whatsapp String?`, `syncUpdatedAt DateTime?`.
- `Lead`: add `nextActionAt DateTime?`, `nextActionNote String?`, `stageChangedAt DateTime @default(now())`.
- `ClientActivity`: new model (`id`, `clientId?`, `leadId?`, `type`, `content`, `createdAt`) with cascade delete to track notes, status transitions, calls/messages, and imports.
- `StudioSettings`: add `googleSheetsWebAppUrl String?`, `googleSheetsSyncSecret String?`, `googleSheetsEnabled Boolean @default(false)`, `googleSheetsLastSyncAt DateTime?`.

## 2. Multi-Source Client & LTV Importer
1. **vCard (`.vcf`)**: Parses `BEGIN:VCARD` entries (`FN`, `N`, `TEL`, `EMAIL`, `ORG`, `NOTE`), handles UTF-8 / Quoted-Printable decoding, lets the photographer search/select specific contacts via checkboxes before import, and deduplicates by email/phone/name.
2. **Scattered Text / DM Parser (IG / TG / Notes)**: Accepts raw copied conversation/notes lines (deterministic extractor + optional `GEMINI_API_KEY` enhancement) to extract Name, `@instagram`, `@telegram`, Phone, Email, Shoot Title, Date, Price, Currency, and optionally create a historical/planned `Shoot` so LTV transfers immediately.
3. **Flexible Table / Google Sheets Copy-Paste Mapper**: Parses uploaded `.xlsx`/`.csv` or pasted TSV/CSV rows with arbitrary headers via an interactive column mapper (`Name`, `Phone`, `Email`, `Instagram`, `Telegram`, `Tags`, `ShootTitle`, `ShootDate`, `ShootPrice`, `Currency`).

## 3. 2-Way Google Sheets Bridge (`Apps Script`)
- `POST /api/integrations/google-sheets`: Constant-time `X-PhotoFlow-Sheets-Secret` auth; handles inbound edits/new rows from Google Sheets (`onEdit` & full sync) with `syncUpdatedAt` LWW loop protection and returns updated `id`, `shootsCount`, and `ltv` summary.
- Outbound push (`pushClientToGoogleSheets` / `syncAllClientsWithGoogleSheets`): Non-blocking update to `googleSheetsWebAppUrl` when clients change or shoot revenue updates.
- Ready-to-copy `Code.gs` Apps Script generator inside the UI modal with auto-filled endpoint and secret.

## 4. CRM 2.0 & UX Upgrade
- **`/leads`**: Kanban + Table view toggle, currency totals per stage, staleness badge (>3 days), overdue/today `nextActionAt` filters, slide-over `LeadDrawer` with activity log and message templates.
- **`/clients` & `/clients/[id]`**: Color-coded `tags`, "Inactive > 6 months" filter, quick `TG`/`IG`/`WA`/`Mail`/`Tel` links, slide-over `ClientDrawer` with LTV & shoot history, activity feed, and customizable response templates.
- **Global UX**: Persistent Dark/Light Mode toggle + `Ctrl+K` / `Cmd+K` Command Palette backed by `GET /api/search`.
