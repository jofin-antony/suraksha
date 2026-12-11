# Suraksha AI (സുരക്ഷ AI) — Environment & Database Setup Guide

Maintainer contact: `jofinantony2004@gmail.com`

## 1. Folder Structure Overview
- `server.ts` — Express full-stack server (port 3000) serving `/api/analyze`, `/api/dataset`, `/api/trending`, `/sitemap.xml`, `/robots.txt`, and Vite/SPA routes with per-slug SEO injection.
- `src/db/schema.ts` — PostgreSQL schema (`users`, `scam_reports`, `trending_scams`).
- `src/db/index.ts` — Lazy `pg.Pool` + Drizzle ORM instance.
- `src/db/seed.ts` — Idempotent Kerala scam advisories & initial anonymized Manglish/Malayalam dataset.
- `src/lib/piiMasker.ts` — Automatic Indian PII scrubber (`+91` phones, UPI IDs, `KL-XX` vehicle numbers, Aadhaar, consumer IDs, bank accounts).
- `src/lib/instantPreCheck.ts` — `<10ms` deterministic pre-check for `.apk`, shortened URLs, KSEB, Digital Arrest, and UPI PIN traps.
- `src/lib/geminiClient.ts` — Server-side `@google/genai` integration calling `gemini-2.5-flash` with Structured JSON Output.
- `supabase/schema.sql` — Portable PostgreSQL / Supabase SQL migration with Row-Level Security (RLS) policies.

## 2. Step-by-Step `.env.local` Setup (Self-Hosting / Local Dev)
1. Copy `.env.example` to `.env.local` (or `.env`).
2. Add your Google Gemini API key from Google AI Studio (`GEMINI_API_KEY`) to `.env.local` (never prefix it with `VITE_` or `NEXT_PUBLIC_`).
3. Set `APP_URL` to your production domain (e.g., `https://suraksha-ai.example.com`) for `sitemap.xml`, `robots.txt`, and watermarked WhatsApp warning cards.
4. For **AI Studio Cloud SQL (PostgreSQL)**: `SQL_HOST`, `SQL_USER`, `SQL_PASSWORD`, and `SQL_DB_NAME` are provisioned automatically.
5. For **Supabase PostgreSQL**: Run `supabase/schema.sql` in the Supabase SQL Editor to create `scam_reports` and `trending_scams` with RLS enabled, then set `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY`.
6. Install dependencies and start the app:
   ```bash
   npm install
   npm run dev
   ```
