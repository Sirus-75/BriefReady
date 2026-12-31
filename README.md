# BriefReady

### Don't build on assumptions. Build on a brief everyone understands.

BriefReady is an AI-powered project requirement intelligence and client collaboration platform built for the **BuildX – Build Meet and Hack** final round by team **Infinite Loop ∞**.

It transforms vague, unstructured client requests into **evidence-backed, editable, versioned project specifications**, then lets clients clarify gaps through a live review portal sent right from the freelancer's own email (**Gmail / default email app + auto-downloaded PDF**) — or lets the freelancer record answers directly in person.

---

## Core Capabilities

- **Ornate Wax-Sealed Envelope Intro & Parallax Transition** — Translucent parchment invitation over a misty castle silhouette, opening via a 4-layer real-photo parallax roll (castle + stone bridge) into the warm plaster landing page.
- **Hardware-Accelerated 3D Brief Puzzle Cube (`three.js`)** — GPU-rendered 3×3×3 Rubik's cube with snappy slice twists, drag-to-orbit, hover-pause, and preset controls synced to the landing page mode pills.
- **3-Tag Evidence-Backed Engine (`Gemini 2.5 Flash`)** — Performs a deep 10–18 item requirement audit separating `Confirmed` (with verbatim `source_quote`), `Unclear`, and `Missing` items across pages, audience, auth/roles, design, content, integrations, SEO/security, hosting, timeline, and acceptance criteria.
- **Impact-Ranked Client Questions & Contradiction Detection** — Generates 8–14 concrete, decision-oriented questions and flags conflicting statements side by side (e.g., *"no accounts"* vs. *"personal dashboard"*).
- **Visual Website Blueprint & Deliverables Checklist** — Converts verified scope into page-by-page specs (`Confirmed` vs `Proposed`) and an editable checklist.
- **Dual Client Clarification Flow** —
  1. **Open in Gmail / Default Email App + Auto-Downloaded PDF** — Generates the client portal link (`/?review=<code>`), downloads the agency-grade PDF summary, and opens a pre-filled draft from the freelancer's own account. *(Resend server-side sending is paused for now and kept modular in `server/src/email.ts` for easy re-enabling later.)*
  2. **In-Person / Manual Entry** — Record answers from calls, meetings, or chats directly into the brief.
- **Live Mail Draft & Tick-Box Response Sheet** — Mirrors the exact email questions and requirement checklist with real-time tick boxes (`Client Portal` / `Manual`), status badges, and one-click refresh.
- **Scope Radar & Append-Only Audit Log** — Tracks every edit, client submission, and baseline approval in `change_events`.
- **Atmospheric Wabi-Sabi Workspace** — Frosted semi-transparent boards floating over the dynamic **Seasonal Tree + Falling Leaves** backdrop with the interactive 3D **Frogurt** mascot and **Liquid Glass Logo Reveal**.

---

## Tech Stack

- **Frontend:** React 18 + Vite + TypeScript + Tailwind CSS v3 + Framer Motion + Three.js + Lucide Icons
- **Backend:** Node.js + Express + TypeScript (`vercel.json` monorepo routing)
- **Validation:** **Zod `.strict()`** (TypeScript equivalent of strict Pydantic validation — rejects unknown fields, enforces types & length caps)
- **AI Integration:** **Gemini API** (backend env only, prompt-injection delimiters, strict JSON output validation, `503` if unconfigured)
- **Database & Security:** **Supabase / PostgreSQL** with full **Row-Level Security (RLS)** policies (`server/supabase-schema.sql`, `503` if unconfigured)
- **PDF Generation:** **PDFKit** (server-side multi-section specification PDF with cover banner, KPI summary cards, 3-tag cards, conflicts, questionnaire, blueprint, checklist, and page numbers)
- **Deployment:** GitHub & Vercel

---

## Security Architecture

- **Lightweight Auth + Ownership (IDOR Protection):** Guest login issues an HMAC-SHA256 signed session token (`timingSafeEqual` verified). Every `/api/projects/:id/*` route enforces `owner_id === req.user.id`.
- **Database RLS Policies:** `server/supabase-schema.sql` enables RLS on all 8 tables with `auth.uid()` ownership isolation and an append-only `change_events` audit trail.
- **Security Headers:** Helmet middleware + `vercel.json` headers (`Content-Security-Policy`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Strict-Transport-Security`, `Referrer-Policy`, `Permissions-Policy`).
- **Strict Input Validation & Size Caps:** Zod `.strict()` on every endpoint, `250kb` JSON body cap, and field-level length limits.
- **Rate Limiting & Replay Protection:** `express-rate-limit` on API, AI, and public client portal endpoints, plus single-submit + `idempotency_key` enforcement on `/api/review/:code/submit`.
- **Sanitized Errors & Secret Hygiene:** Missing DB/API states return safe `503` messages without leaking internal env names or paths. Real secrets stay in backend env vars (`server/.env` is strictly git-ignored).
- **Same-Origin Safe CORS:** Allows same-origin Vercel rewrites, `localhost`, and configured `ALLOWED_ORIGINS` while blocking untrusted third-party origins.

---

## Project Structure

```text
BriefReady/
├── client/                              # React + Vite + TypeScript + Tailwind frontend
│   ├── public/                          # Static local assets (no external CDN dependencies)
│   │   ├── bridge-fg.jpg                # Foreground stone bridge for parallax transition
│   │   ├── castle-bg.png                # Castle silhouette backdrop for letter & parallax
│   │   └── landing-book-bg.jpg          # Light translucent golden book layer on landing page
│   ├── src/
│   │   ├── components/
│   │   │   ├── ui/
│   │   │   │   ├── ai-agent-mascot.tsx          # 3D Three.js Frogurt companion mascot
│   │   │   │   ├── brief-puzzle-cube.tsx        # Hardware-accelerated 3D Rubik's cube
│   │   │   │   ├── liquid-glass-logo-reveal.tsx # WebGL2 liquid glass logo reveal overlay
│   │   │   │   └── parallax-scrolling.tsx       # 4-layer castle & bridge parallax transition
│   │   │   ├── ClientPortalView.tsx     # Public client review portal (?review=CODE)
│   │   │   ├── EnvelopeIntro.tsx        # Wax-sealed translucent parchment letter intro
│   │   │   ├── LandingPage.tsx          # Warm plaster hero, particles, mode pills & cube
│   │   │   ├── SeasonalBackdrop.tsx     # Time-of-day seasonal tree & falling leaves
│   │   │   └── WorkspaceView.tsx        # 5-tab frosted workspace, PDF, Gmail/mailto & sheet
│   │   ├── lib/
│   │   │   ├── api.ts                   # Typed API client with session token header
│   │   │   ├── types.ts                 # Shared TypeScript interfaces
│   │   │   └── utils.ts                 # Tailwind class merge helper
│   │   ├── App.tsx                      # Routes Intro -> Landing -> Workspace / Client Portal
│   │   ├── index.css                    # Wabi-Sabi design tokens & typography
│   │   └── main.tsx                     # React entry point
│   ├── index.html
│   ├── package.json
│   ├── postcss.config.js
│   ├── tailwind.config.js
│   ├── tsconfig.json
│   └── vite.config.ts
├── server/                              # Node.js + Express + TypeScript API
│   ├── src/
│   │   ├── auth.ts                      # HMAC-SHA256 guest login tokens & auth middleware
│   │   ├── email.ts                     # PDFKit brief generator (+ paused Resend helper)
│   │   ├── gemini.ts                    # Deep Gemini AI audit + prompt-injection guardrails
│   │   ├── index.ts                     # Express routes, Helmet, CORS, rate limiters
│   │   ├── schemas.ts                   # Strict Zod (.strict()) schemas
│   │   └── store.ts                     # Supabase PostgreSQL repository (strict, no fake DB)
│   ├── supabase-schema.sql              # 8-table schema + RLS security policies
│   ├── .env.example                     # Safe environment variable template
│   ├── package.json
│   └── tsconfig.json
├── .gitignore                           # Ignores node_modules, dist, and all .env files
├── package.json                         # Root monorepo scripts
├── vercel.json                          # Vercel services routing + security headers
└── README.md                            # Project documentation
```

---

## Getting Started

```bash
git clone https://github.com/Sirus-75/BriefReady.git
cd BriefReady
npm run install:all
```

1. Copy `server/.env.example` to `server/.env` and set:
   - `SUPABASE_URL`
   - `SUPABASE_SERVICE_ROLE_KEY`
   - `GEMINI_API_KEY`
   - `SESSION_SECRET` *(generate with `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`)*
   - *(Optional later)* `RESEND_API_KEY`
2. Run `server/supabase-schema.sql` in your Supabase **SQL Editor** (`create table if not exists` — safe with no overwrites).
3. Start locally in two terminals:

```bash
npm run dev         # Starts Express API on http://localhost:4000
npm run dev:client  # Starts React Vite app on http://localhost:5173
```

---

## Deployment

- **Repository:** [https://github.com/Sirus-75/BriefReady](https://github.com/Sirus-75/BriefReady)
- **Hosting:** Vercel (monorepo `client/` + `server/` routed via `vercel.json`). Add the required environment variables under **Vercel → Project Settings → Environment Variables** (`SUPABASE_URL` as Config; keys & `SESSION_SECRET` as Secret) and redeploy.

---

## Team — Infinite Loop ∞

| Member | Role |
|---|---|
| **Soumik Pal** *(Leader)* | Backend, Architecture, Security, AI Integration & ML |
| **Radhika Agrawal** | Frontend Design, UX, Research & Pitch |
