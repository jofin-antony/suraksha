# Suraksha AI (സുരക്ഷ AI)

**Kerala's Malayalam, Manglish & English Scam, Fake e-Challan APK, and Digital Arrest Checker.**

Suraksha AI helps families and senior citizens in Kerala verify suspicious SMS messages, WhatsApp forwards, screenshots, and voice descriptions in seconds—with clear Malayalam explanations, voice readouts, and one-tap **1930 Cyber Helpline** recovery steps.

---

## Features

- **Instant Pre-Check (`<10ms`)**: Detects high-risk Kerala scam indicators immediately on-device (`.apk` traffic challan attachments, shortened links, KSEB 9:30 PM disconnection threats, "Digital Arrest" threats, and UPI PIN traps).
- **Automatic PII Scrubber**: Masks Indian mobile numbers, UPI IDs, Aadhaar numbers, `KL-XX` vehicle registrations, bank accounts, and consumer IDs before AI analysis or storage.
- **Text, Screenshot & Voice Scanning**: Paste SMS/WhatsApp text, upload/paste screenshots (with Gemini Vision + offline Tesseract OCR fallback), or speak in Malayalam/English.
- **Malayalam Voice Readout**: Generates natural Malayalam audio guidance so elderly parents can listen instead of reading small text.
- **Emergency Playbooks & 1930 Complaint Draft**: Step-by-step recovery checklist, official helpline verification (`1930`, KSEB `1912`, `cybercrime.gov.in`), copy-ready complaint summary, and shareable WhatsApp warning cards.
- **Family Guardian Alert**: Save a trusted family member's WhatsApp number for one-tap alerts.
- **Anonymized Scam Dataset (`/dataset`)**: Searchable, filterable, PII-masked dataset with JSON and CSV export.
- **PWA Ready**: Installable on Android/iOS with offline rule-based fallback.

---

## Tech Stack

- **Frontend**: React 19, TypeScript, Vite, Tailwind CSS v4, Lucide Icons, Motion, `vite-plugin-pwa`, Tesseract.js
- **Backend**: Node.js, Express (`server.ts`)
- **AI**: Google `@google/genai` SDK (`gemini-3.5-flash-lite`, `gemini-4-hydrogen`, `gemini-3.8-flash-lite-tts`)
- **Database**: PostgreSQL with Drizzle ORM (with automatic local store fallback when no database socket is configured)
- **Auth (Optional)**: Firebase Authentication (Google Sign-In for personal scan history and guardian backup)

---

## Hosting Note (GitHub Pages vs Full-Stack Hosting)

**GitHub Pages cannot run this app as-is.** GitHub Pages only serves static HTML/CSS/JS files and does not run the Node.js Express backend (`server.ts`). Putting `GEMINI_API_KEY` in client-side code on GitHub Pages would expose your API key publicly.

To host from a GitHub repository for free, connect your GitHub repo to a platform that supports Node.js servers:
- **Google Cloud Run** (free tier)
- **Render** / **Railway** / **Fly.io** (connect GitHub repo → `npm run build` → `npm start`)

Your public URL on those platforms can then be mapped to any custom domain you own (for example `https://suraksha-ai.in`).

---

## Local Setup

### 1. Clone & Install

```bash
git clone https://github.com/<your-username>/<your-repo>.git
cd <your-repo>
npm install
```

### 2. Configure Environment Variables

Create a `.env` file in the project root (never commit `.env` to GitHub):

```env
GEMINI_API_KEY=your_gemini_api_key_here
APP_URL=http://localhost:3000
PORT=3000
```

Optional PostgreSQL variables (if connecting a PostgreSQL database; otherwise the app uses its built-in local store automatically):

```env
SQL_HOST=localhost
SQL_USER=postgres
SQL_PASSWORD=your_password
SQL_DB_NAME=suraksha_ai
```

### 3. Run in Development

```bash
npm run dev
```

The app and API server will start on `http://localhost:3000`.

### 4. Production Build & Start

```bash
npm run build
npm start
```

---

## Scripts

| Command | Description |
| :--- | :--- |
| `npm run dev` | Start Express + Vite dev server (`tsx server.ts`) |
| `npm run build` | Build production frontend bundle into `dist/` |
| `npm start` | Run production server (`tsx server.ts`) |
| `npm run lint` | TypeScript type check (`tsc --noEmit`) |

---

## Project Structure

```text
├── server.ts                  # Express API + Vite/static SPA & SEO metadata server
├── src/
│   ├── pages/                 # Home scanner, Dataset explorer, Safety guide, Scam advisories
│   ├── components/            # Header, Footer, AnalysisResultCard, PWAInstallBanner
│   ├── db/                    # Drizzle schema, seed data, and resilient data store
│   ├── lib/                   # Gemini client, PII masker, instant pre-check, playbooks, canvas card
│   └── data/                  # Initial Kerala scam advisories
├── public/                    # PWA icons and favicons
├── supabase/schema.sql        # Optional PostgreSQL / Supabase schema reference
└── .env.example               # Example environment configuration
```

---

## Emergency Helplines (India / Kerala)

- **National Cyber Crime Helpline**: `1930`
- **National Cyber Crime Portal**: [https://cybercrime.gov.in](https://cybercrime.gov.in)
- **KSEB Official Helpline**: `1912`

## Maintainer

- Email: `jofinantony2004@gmail.com`
