# Claude Code Instructions

## Project Context
- Read `spec.md` (`SPEC.md`) for architecture, phased roadmap, and strict anti-requirements.
- Read `HANDOFF.md` for what is already built, verified, and pending.
- Read `prisma/schema.prisma` before touching any database logic.

## Strict Rules
- DO NOT rewrite or refactor working code from previous phases unless explicitly asked.
- DO NOT read or expose values from `.env` (use `.env.example` for reference).
- Always run `npm run build` or `npx tsc --noEmit` after major changes to verify TypeScript types.
- Ask for confirmation before running destructive DB commands (`prisma migrate reset`, `docker compose down -v`).

## Stack & Verified Conventions
- **Framework:** Next.js 15.5.29 (App Router, TypeScript `strict`, standalone output in `next.config.ts`).
- **UI & Validation:** Tailwind CSS v4 (`src/app/globals.css`), shadcn/ui (`src/components/ui/*`), Lucide icons, Zod (`src/lib/validations.ts`).
- **Database:** PostgreSQL 16 + Prisma 6.19.3 (`src/lib/db.ts`). Convert Prisma `Decimal` fields to `number` and `Date` to ISO strings before passing props to Client Components.
- **Auth & Security:** Single-admin HMAC-SHA256 cookie auth (`src/lib/auth.ts`, `src/middleware.ts`). Every Server Action (`src/app/actions/*`) and API route (`src/app/api/*`) must call `requireAdminSession()` / `isAuthenticatedAdmin()` and validate inputs with Zod. Never expose secrets via `NEXT_PUBLIC_*`.
- **i18n:** Keep all UI copy in `src/lib/i18n/uk.ts` (Ukrainian default, dictionary structure ready for DE/EN).
- **Imports:** Use `@/*` path alias (`src/*`) rather than deep relative paths.

## Commands (from `package.json` & `docker-compose.yml`)
- `npm run dev` — Start local dev server (`next dev --turbopack`)
- `npm run typecheck` — Run `tsc --noEmit`
- `npm run lint` — Run `next lint`
- `npm run build` — Production build (`next build`)
- `npm run db:generate` — Run `prisma generate`
- `npm run db:migrate` — Run `prisma migrate deploy`
- `docker compose up -d --build` — Run PostgreSQL 16 + Next.js app locally
