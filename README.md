# BriefReady

### Don't build on assumptions. Build on a brief everyone understands.

BriefReady is an AI-powered project requirement intelligence and client collaboration platform built for the **BuildX – Build Meet and Hack** final round by team **Infinite Loop ∞**.

It transforms vague, unstructured client requests into **evidence-backed, editable, versioned project specifications**, then lets clients clarify gaps via a branded **Resend summary email + PDF + review portal** — or lets the freelancer record answers directly in person.

---

## Core Capabilities

- **3-Tag Evidence-Backed Engine** — Separates every item into `Confirmed`, `Unclear`, or `Missing`, attaching exact client `source_quote` evidence so AI suggestions are never silently promoted into facts.
- **Interactive 3D Brief Puzzle Cube** — Landing page centerpiece visualizing raw requests aligning into structured specs.
- **Visual Website Blueprint** — Converts structured requirements into page-by-page specs and an editable deliverables checklist.
- **Contradiction & Conflict Detection** — Flags incompatible requirements side by side (e.g., *"no user accounts"* vs. *"personal dashboard"*).
- **Dual Client Clarification Flow** —
  1. **Resend Branded Summary Email** with attached **server-side PDF** and client review link.
  2. **In-Person / Manual Entry** allowing freelancers to record answers from calls, chats, or meetings directly into the brief.
- **Scope Radar & Append-Only Audit Log** — Tracks every update, client submission, and baseline approval in `change_events`.

---

## Tech Stack

- **Frontend:** React 18 + Vite + TypeScript + Tailwind CSS v3 + Framer Motion + Lucide Icons (Wabi-Sabi tactile aesthetic)
- **Backend:** Node.js + Express + TypeScript (`vercel.json` monorepo routing)
- **Validation:** **Zod `.strict()`** (TypeScript equivalent of strict Pydantic validation — rejects unknown fields, enforces types & length limits)
- **AI Integration:** **Gemini API** (backend `.env` only, prompt-injection delimiters, strict JSON output validation, safe local fallback if key is unset)
- **Database & Security:** **Supabase / PostgreSQL** with full **Row-Level Security (RLS)** & ownership policies (`server/supabase-schema.sql`)
- **Email & PDF:** **Resend** + **PDFKit** (server-side generated PDF summary attachment)
- **Deployment:** GitHub & Vercel

---

## Security Architecture

- **Lightweight Auth + Ownership (IDOR Protection):** Guest login creates an HMAC-signed session token (`timingSafeEqual` verified). Every `/api/projects/:id/*` route verifies `owner_id === req.user.id`.
- **Database RLS Policies:** `server/supabase-schema.sql` enables RLS on all 8 tables with strict `auth.uid()` isolation and an append-only `change_events` audit trail.
- **Security Headers:** Helmet middleware + `vercel.json` headers (`Content-Security-Policy`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Strict-Transport-Security`, `Referrer-Policy`, `Permissions-Policy`).
- **Strict Input Validation & Size Caps:** Zod `.strict()` on all endpoints, `250kb` JSON body cap, and field-level length limits.
- **Rate Limiting & Replay Protection:** `express-rate-limit` on API, AI, and public client portal endpoints, plus single-submit + `idempotency_key` enforcement on `/api/review/:code/submit`.
- **Strict CORS Allowlist & Env-Only Secrets:** API keys (`GEMINI_API_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `RESEND_API_KEY`) live only in backend environment variables.

---

## Project Structure

```text
BriefReady-/
├── client/                  # React + Vite + Tailwind Wabi-Sabi frontend
│   └── src/
│       ├── components/
│       │   ├── ui/brief-puzzle-cube.tsx
│       │   ├── LandingPage.tsx
│       │   ├── WorkspaceView.tsx
│       │   └── ClientPortalView.tsx
│       └── lib/
├── server/                  # Express + TypeScript API
│   ├── src/
│   │   ├── index.ts         # Routes, Helmet, CORS, rate limiters
│   │   ├── schemas.ts       # Strict Zod schemas
│   │   ├── auth.ts          # Guest login HMAC session tokens
│   │   ├── store.ts         # Supabase + in-memory dev store
│   │   ├── gemini.ts        # Gemini AI pipeline + prompt guardrails
│   │   └── email.ts         # Resend branded email + PDFKit generator
│   ├── supabase-schema.sql  # Full schema + RLS security policies
│   └── .env.example
├── vercel.json              # Services routing + security headers
└── package.json
```

---

## Getting Started

```bash
git clone https://github.com/Sirus-75/BriefReady-.git
cd BriefReady-
npm run install:all
```

Copy `server/.env.example` to `server/.env` and add your keys (`GEMINI_API_KEY`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `RESEND_API_KEY`, `SESSION_SECRET`).

Run locally in two terminals:

```bash
npm run dev         # Starts Express API on http://localhost:4000
npm run dev:client  # Starts React Vite app on http://localhost:5173
```

---

## Team — Infinite Loop ∞

| Member | Role |
|---|---|
| **Soumik Pal** *(Leader)* | Backend, Architecture, Security, AI Integration & ML |
| **Radhika Agrawal** | Frontend Design, UX, Research & Pitch |
