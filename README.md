# BriefReady

### Don't build on assumptions. Build on a brief everyone understands.

BriefReady is a production-grade AI project requirement intelligence and client collaboration platform built for the **BuildX – Build Meet and Hack** final round by team **Infinite Loop ∞**.

It transforms vague, unstructured client requests into **evidence-backed, editable, versioned project specifications**, then lets clients clarify gaps through a live review portal sent right from the freelancer's own email (**Gmail / default email app + auto-downloaded PDF**) — or lets the freelancer record answers directly in person.

---

## Core Capabilities

- **Ornate Wax-Sealed Envelope Intro & Parallax Transition** — Translucent parchment invitation over a misty castle silhouette, opening via a 4-layer real-photo parallax roll (castle + stone bridge) into the warm plaster landing page.
- **Hardware-Accelerated 3D Brief Puzzle Cube (`three.js`)** — GPU-rendered 3×3×3 Rubik's cube with snappy slice twists, drag-to-orbit, hover-pause, and preset controls synced to the landing page mode pills.
- **Scroll-Triggered Parchment-to-Blueprint Reveal** — Before/After showcase demonstrating a vague client message transforming sequentially into `FACT` (green), `UNCLEAR` (amber), and `MISSING` (red) blueprint items.
- **Studio Portal Transition & Liquid-Glass Emblem** — Clicking **Open Studio** zooms the 3D cube camera into a portal wash featuring the liquid-glass **Infinite Loop Studio** emblem before lifting a mist curtain onto the live workspace.
- **3-Tag Evidence-Backed Engine + Importance Tiering (`Gemini API`)** — Deep requirement audit separating `Confirmed` (with verbatim `source_quote`), `Unclear`, and `Missing` items, prioritized as **`required`**, **`optional`**, or **`not_applicable`** with strict `project_type` consistency.
- **Full Inline Editing & Project Management** — Inline requirement **Edit**, **+ Add Requirement**, and **Delete**, plus sidebar **Delete Project** (`DELETE /api/projects/:id` with ownership check) and editable deliverables checklist.
- **Impact-Ranked Client Questions & Contradiction Detection** — Generates concrete, decision-oriented questions and flags conflicting statements side by side for client resolution.
- **Visual Website Blueprint & `BRIEF UNDERSTOOD` Stamp** — Converts verified scope into page-by-page specs (`Confirmed` vs `Proposed`) with an animated completion stamp after analysis.
- **Dual Client Clarification Flow** —
  1. **Open in Gmail / Default Email App + Auto-Downloaded PDF** — Generates the live-origin client portal link (`/?review=<code>`), downloads the agency-grade **PDFKit** summary, and opens a pre-filled draft from the freelancer's own account. *(Resend server-side sending is paused for now and kept modular in `server/src/email.ts` for optional future re-enabling.)*
  2. **In-Person / Manual Entry** — Record answers from calls, meetings, or chats directly into the brief.
- **Live Mail Draft & Tick-Box Response Sheet** — Mirrors the exact email questions and requirement checklist with real-time tick boxes (`Client Portal` / `Manual`), status badges, and one-click refresh.
- **Scope Radar & Append-Only Audit Log** — Includes a **Pending Scope Additions (Needs Sign-Off)** panel with 1-click **Accept into Scope** / **Dismiss** buttons and tracks every edit, client submission, and baseline approval in `change_events`.
- **Automatic Seasonal Studio Environment** — Frosted semi-transparent boards floating over a real-time **Day/Night + Seasonal Tree** backdrop (`Spring`/`Summer`/`Autumn`/`Winter`), the interactive 3D **Frogurt** mascot, and the transparent **Infinite Loop ∞** footer logo across all pages.

---

## Tech Stack

- **Frontend:** React 18 + Vite + TypeScript + Tailwind CSS v3 + Framer Motion + Three.js + Lucide Icons
- **Backend:** Node.js + Express + TypeScript (`vercel.json` monorepo routing)
- **Validation:** **Zod `.strict()`** (TypeScript equivalent of strict Pydantic validation — rejects unknown fields, enforces types & length caps)
- **AI Integration:** **Gemini API** (backend env only, prompt-injection delimiters, `thinkingBudget: 0`, auto model fallback/discovery across `gemini-2.0-flash` / `2.0-flash-lite` / `2.5-flash-lite` / `2.5-flash` / `1.5-flash`, strict normalization, `503` if unconfigured)
- **Database & Security:** **Supabase / PostgreSQL** with full **Row-Level Security (RLS)** policies (`server/supabase-schema.sql`, strict `503` if unconfigured — no fake in-memory fallback)
- **PDF Generation:** **PDFKit** (server-side multi-section specification PDF with cover banner, KPI summary cards, verbatim request box, 3-tag cards with priority badges, conflicts, questionnaire, blueprint, checklist, and page numbers)
- **Deployment:** GitHub & Vercel

---

## Security Architecture

- **Lightweight Auth + Ownership (IDOR Protection):** Guest login issues an HMAC-SHA256 signed session token (`timingSafeEqual` verified). Every `/api/projects/:id/*` route (including `DELETE /api/projects/:id`) enforces `owner_id === req.user.id`.
- **Database RLS Policies:** `server/supabase-schema.sql` enables RLS on all 8 tables with `auth.uid()` ownership isolation and an append-only `change_events` audit trail.
- **Security Headers:** Helmet middleware + `vercel.json` headers (`Content-Security-Policy`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Strict-Transport-Security`, `Referrer-Policy`, `Permissions-Policy`).
- **Strict Input Validation & Size Caps:** Zod `.strict()` on every endpoint, `250kb` JSON body cap, and field-level length limits.
- **Rate Limiting & Replay Protection:** `express-rate-limit` on API, AI, and public client portal endpoints, plus single-submit + `idempotency_key` enforcement on `/api/review/:code/submit`.
- **Sanitized Errors & Secret Hygiene:** Missing DB/API states return safe `503` messages without leaking internal env names or paths. Real secrets stay in backend env vars (`server/.env` is strictly git-ignored).
- **Same-Origin Safe CORS:** Allows same-origin Vercel rewrites, `localhost`, and configured `ALLOWED_ORIGINS` while blocking untrusted third-party origins.

---

## Changes from Original Proposal

- **Stack Consolidation:** Switched planned Python/FastAPI + Render backend to **Node.js + Express + TypeScript** inside a single Vercel monorepo, replacing Pydantic with **Zod `.strict()`** for shared type safety.
- **AI Provider:** Switched from OpenAI API to **Google Gemini API** with fast `thinkingBudget: 0` config and automatic model fallback/discovery.
- **Client Email Delivery:** Replaced mandatory automated Resend magic-link emails with a freelancer-controlled **Gmail / default email draft + auto-downloaded PDF** flow plus **In-Person / Manual Entry**. *(Resend kept modular in `server/src/email.ts`.)*
- **Auth & Access:** Used lightweight HMAC-SHA256 **Guest Login** + strict `owner_id` checks to keep judging frictionless while maintaining IDOR protection.
- **Smarter Classification:** Extended the 3-tag system with **importance tiering** (`required` / `optional` / `not_applicable`) and strict `project_type` alignment so optional features aren't treated as missing blockers.
- **PDF Promoted to Core:** Upgraded PDF export from optional P2 polish to a formatted **PDFKit** handoff document.
- **Added Workflow Features:** Added inline requirement **Add/Edit/Delete**, **Delete Project**, **Scope Radar `Accept into Scope` / `Dismiss`**, **Live Mail Draft & Tick-Box Response Sheet**, **Parchment-to-Blueprint showcase**, and the **liquid-glass Infinite Loop ∞** portal and footer branding.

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
│   │   │   │   ├── liquid-glass-logo-reveal.tsx # WebGL2 liquid-glass Infinite Loop ∞ reveal
│   │   │   │   └── parallax-scrolling.tsx       # 4-layer castle & bridge parallax transition
│   │   │   ├── BeforeAfterShowcase.tsx  # Scroll-triggered Parchment-to-Blueprint reveal
│   │   │   ├── ClientPortalView.tsx     # Public client review portal (?review=CODE)
│   │   │   ├── EnvelopeIntro.tsx        # Wax-sealed translucent parchment letter intro
│   │   │   ├── InfiniteLoopFooter.tsx   # Transparent Infinite Loop ∞ footer logo
│   │   │   ├── LandingPage.tsx          # Warm plaster hero, particles, mode pills & cube
│   │   │   ├── SeasonalBackdrop.tsx     # Automatic real-time seasonal tree backdrop
│   │   │   └── WorkspaceView.tsx        # 5-tab Studio, inline CRUD, Scope Radar, PDF & mail
│   │   ├── lib/
│   │   │   ├── api.ts                   # Typed API client with session token header
│   │   │   ├── types.ts                 # Shared TypeScript interfaces
│   │   │   └── utils.ts                 # Tailwind class merge helper
│   │   ├── App.tsx                      # Crest loader -> Intro -> Landing -> Portal -> Studio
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
│   │   ├── gemini.ts                    # Deep Gemini AI audit, fallback & importance tiering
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

## Getting Started (For a New Developer)

### Prerequisites
- **Node.js 18+** and `npm`
- A free **[Supabase](https://supabase.com)** project
- A free **[Google AI Studio](https://aistudio.google.com)** Gemini API key

### 1. Clone & install everything
```bash
git clone https://github.com/Sirus-75/BriefReady.git
cd BriefReady
npm run install:all
```

### 2. Configure environment variables
Copy `server/.env.example` to `server/.env` and fill in:

| Variable | Required | Where to get it | Purpose |
|---|---|---|---|
| `SUPABASE_URL` | Yes | Supabase → Settings → API | PostgreSQL project URL |
| `SUPABASE_SERVICE_ROLE_KEY` | Yes | Supabase → Settings → API | Server-side DB access (never expose to client) |
| `GEMINI_API_KEY` | Yes | Google AI Studio → Get API key | Requirement analysis & question generation |
| `SESSION_SECRET` | Yes | Run `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"` | Signs HMAC-SHA256 session tokens |
| `APP_BASE_URL` | Local: optional | `http://localhost:5173` | Base URL fallback for generated review links |
| `ALLOWED_ORIGINS` | Local: optional | `http://localhost:5173` | Comma-separated CORS allowlist |
| `RESEND_API_KEY` | Optional (paused) | resend.com | Future automated server-side email sending |

### 3. Initialize the database
Paste and run `server/supabase-schema.sql` inside your Supabase **SQL Editor**. Every table uses `create table if not exists`, so it is safe to run without overwriting existing tables.

### 4. Start the entire app with one command
```bash
npm run start:all
```
- **Frontend:** `http://localhost:5173`
- **Backend API:** `http://localhost:4000` (health check: `http://localhost:4000/api/health`)

*(You can also run them separately with `npm run dev` for the API and `npm run dev:client` for the React app. To type-check and build both: `npm run build`.)*

---

## Roadmap — Next 3 Things We'd Build

1. **Automated Email Delivery & Verification (Re-enable Resend + Token Hashing)**  
   *Why:* Right now the freelancer sends the pre-filled Gmail draft + PDF manually to avoid DNS setup hurdles. Re-enabling server-side Resend with hashed, expiring magic links (`token_hash`, `expires_at`, `revoked_at`) enables hands-off delivery, open tracking, and automatic link revocation when resending.
2. **Real Freelancer Accounts & Optimistic Concurrency Control**  
   *Why:* Guest Login makes demos frictionless, but production agencies need persistent multi-device login (Supabase Auth) and version checks (`If-Match` / `version_number`) on `PATCH /api/projects/:id/brief` so two open tabs can never overwrite each other's requirement edits.
3. **Scope Change Impact Estimates & Reusable Project Templates**  
   *Why:* When a client submits a new feature in **Scope Radar**, showing transparent effort/screen/integration impact ranges (not guesswork numbers) and offering starter checklists for portfolio, booking, and e-commerce sites turns BriefReady into a repeatable pre-development workflow for freelancers.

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
