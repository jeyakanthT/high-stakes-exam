# High Stakes Exam - Engineering Workspace

Week 1 foundation is initialized for the NEET MVP:

- `apps/web`: Next.js app shell with protected `/dashboard` route
- `apps/api`: Hono API with health endpoint and auth/RBAC middleware
- `supabase/migrations`: Initial schema for core MVP entities

## Quick Start

1. Install dependencies:
   - `cmd /c "cd /d c:\Workplace\SendraInfotech\high-stakes-exam && npm install concurrently --save-dev"`
   - `cmd /c "cd /d c:\Workplace\SendraInfotech\high-stakes-exam\apps\api && npm install"`
   - `cmd /c "cd /d c:\Workplace\SendraInfotech\high-stakes-exam\apps\web && npm install"`
2. Copy `.env.example` to `.env` and fill values as needed.
   - For environment-specific setup, use `.env.development.example` and `.env.production.example`.
   - Keep `.env` for local dev only, and provision production values in your deployment platform.
3. Run both services:
   - `cmd /c "cd /d c:\Workplace\SendraInfotech\high-stakes-exam && npm run dev"`

## API Auth Format (Dev)

Preferred format:

- `Authorization: Bearer dev:<instituteCode>:<role>:<memberSequence>`
- Example: `Bearer dev:institutecode:student:0001`

Generated identity shape:

- `userId`: `<role><memberSequence>` (example: `student0001`)
- `email`: `<role><memberSequence>@c<instituteCode>` (example: `student0001@cinstitutecode`)

Supported roles:

- `student`
- `coach`
- `admin`
- `superadmin`

Legacy format `Bearer dev:<role>:<userId>` is still accepted for backward compatibility.

## Core Endpoints

- `GET /health`
- `GET /v1/me` (auth required)
- `GET /v1/partner/students` (admin and superadmin roles)
- `GET /v1/coach/sessions` (coach role)
- `GET /v1/weak-areas?limit=3` (student and coach roles; W4 weak chapter ranking + trend)
- `POST /v1/practice/attempts` (returns `explanation_source` as `seed`, `gemini`, `cache`, or `fallback`)

## Gemini AI Scaffold (W3)

- Configure `GEMINI_API_KEY` to enable wrong-answer explanation generation.
- Optional tuning:
   - `GEMINI_MODEL` (default: `gemini-1.5-pro`)
   - `GEMINI_TIMEOUT_MS` (default: `8000`)
   - `EXPLANATION_CACHE_TTL_MS` (default: `21600000` = 6h)
- If Gemini is not configured or fails, API falls back to seeded explanation text.

## Institute Onboarding (Web)

- Admin and superadmin page: `/institute/onboarding`
- Upload/paste CSV with headers `role,memberSequence` (optional `displayName`)
- Bulk-generated identities follow:
   - `userId`: `<role><memberSequence>`
   - `email`: `<role><memberSequence>@c<instituteCode>`

Superadmin global onboarding:

- Dedicated login route: `/superadmin/login`
- Same route: `/institute/onboarding`
- CSV must include `instituteCode,role,memberSequence` (optional `displayName`)
- Enables onboarding for multiple institutes in one import.

## Next Milestones

- W1: Wire Supabase Auth JWT verification in API middleware
- W2: Build question fetch + attempt submission APIs and practice flow UI
- W3: Integrate AI explanation service with caching

## W1 Setup Validation

- Runbook: `docs/w1-supabase-setup-and-verification.md`
- Automated check: `npm.cmd run verify:w1` (requires API and web dev servers running)

## W2 Practice Validation

- Runbook: `docs/w2-practice-verification.md`
- Automated check: `npm.cmd run verify:w2` (requires API server running)

## W3 AI Validation

- Automated check: `npm.cmd run verify:w3`
- Verifies fallback, gemini, and cache explanation behavior and updates W3 issue evidence notes.
- Latency check: `npm.cmd run verify:w3-latency`
- Verifies p95 latency over N attempts and updates W3 issue latency evidence notes.

## W4 Weak Area Validation

- Automated check: `npm.cmd run verify:w4`
- Verifies weak-area ranking updates after a new wrong attempt, validates top-N weak-area ordering, and updates W4 issue evidence notes.

