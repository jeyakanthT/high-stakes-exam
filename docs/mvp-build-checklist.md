# MVP Build Checklist (Q1 2026)

This checklist is the operational build plan for the NEET MVP.

## Scope Lock

MVP scope is intentionally narrow:

- Exam: NEET only
- Languages: English (`en`) at launch, Tamil (`ta`) by week 6
- Delivery: Web-first PWA (mobile-friendly), not native apps
- AI: Wrong-answer explanations and weak chapter detection only

---

## Exit Criteria (MVP Complete)

MVP is complete only when all below are true:

- 100 pilot students can sign in and attempt questions without critical errors
- AI explanation appears within 6 seconds for wrong answers (p95)
- Weekly weak chapter summary is visible for each student
- Coaching centers can add/view students from partner admin
- Razorpay test-to-live flow is verified end to end

---

## Work-When-Free Mode (Auto-Align Flow)

If you are not following fixed weekly schedules, execute using this flow.

## Step 1: Choose available time now

- 30-45 min session
- 60-90 min session
- 2-4 hour session

## Step 2: Pick the next task automatically

Always choose the highest-priority unblocked task in this order:

1. Blockers that stop other work
2. Pilot readiness tasks
3. Quality gates
4. Remaining owner tasks

## Step 3: Use session-fit task types

- 30-45 min: reviews, QA passes, docs, small bug fix, prompt refinement
- 60-90 min: single API endpoint, single UI module, integration step, test batch
- 2-4 hours: complete feature slice, payment flow segment, dashboard feature, hardening task

## Step 4: Stop with clean handoff

Before ending a session, always update:

- Task status (done or in progress)
- What changed
- Exact next action for next free session

## Step 5: Advance by milestones, not dates

Work in this fixed sequence regardless of calendar:

1. Foundation
2. Practice Flow
3. AI + Weak Areas
4. Coach + Partner Operations
5. Payments + Hardening

---

## Owner-Based Sprint Tasks (With Effort)

Effort convention:

- `h` = focused engineering/content/ops hours
- `d` = business days

## Founder

- [ ] W1: Finalize MVP scope lock and publish v1 backlog (`4h`)
- [ ] W1: Confirm pilot targets (2 coaching centers, 100 students) and success metrics (`6h`)
- [ ] W2: Approve NEET content quality rubric for 500-question seed (`4h`)
- [ ] W3: Review explanation quality samples in `en` and sign off release bar (`4h`)
- [ ] W5: Approve partner onboarding flow and CSV format (`3h`)
- [ ] W6: Run end-to-end dry run (signup -> practice -> AI explanation -> payment -> coach booking) (`1d`)

## Dev

- [ ] W1: Create Supabase project and configure `dev`/`prod` environments (`6h`)
- [ ] W1: Enable Auth and RBAC roles (`student`, `admin`, `coach`) (`6h`)
- [ ] W1: Create DB schema (`students`, `questions`, `attempts`, `weak_areas`, `coach_sessions`, `payments`) (`1d`)
- [ ] W1: Set up API service (Node.js + Hono) with health check and auth middleware (`1d`)
- [ ] W1: Set up Next.js app shell with protected routes (`1d`)
- [ ] W2: Build question fetch API (subject/chapter/difficulty filters) (`6h`)
- [ ] W2: Build attempt submission API + correctness evaluation (`6h`)
- [ ] W2: Persist attempt telemetry (`question_id`, `student_id`, `is_correct`, `time_ms`, `chapter`) (`4h`)
- [ ] W2: Build student practice UI (select subject, answer flow, score summary) (`1.5d`)
- [ ] W3: Integrate Gemini API for wrong-answer explanations (`1d`)
- [ ] W3: Add explanation prompt template with exam/chapter/language context (`4h`)
- [ ] W3: Add explanation cache to reduce token spend (`6h`)
- [ ] W4: Implement weak chapter calculator (wrong-count + rolling 7-day trend) (`6h`)
- [ ] W4: Add weak chapter dashboard widgets (top 3 focus areas) (`6h`)
- [ ] W5: Build coach scheduling page (Calendly or Google Calendar integration) (`1d`)
- [ ] W5: Add `coach_sessions` CRUD + completion status (`6h`)
- [ ] W5: Build partner admin panel (add student, CSV import, basic progress) (`1.5d`)
- [ ] W5: Add audit log for partner-admin actions (`4h`)
- [ ] W6: Integrate Razorpay checkout (test mode) (`1d`)
- [ ] W6: Verify webhook signature + payment status transitions (`6h`)
- [ ] W6: Enable PWA install + offline cache for recent 50 questions (`1d`)
- [ ] W6: Add error boundaries/fallback UI for API and AI failures (`4h`)
- [ ] W6: Add analytics events (`signup`, `attempt_start`, `attempt_submit`, `payment_success`) (`4h`)

## Content

- [ ] W1: Prepare chapter coverage plan for 500 NEET seed questions (`6h`)
- [ ] W2: Seed 500 validated NEET questions with chapter/difficulty tags (`3d`)
- [ ] W2: QA sample of 50 questions for answer-key and explanation readiness (`1d`)
- [ ] W3: Review 100 AI-generated explanations and mark pass/fail (`1d`)
- [ ] W4: Sign off weak-chapter mapping accuracy for top 10 chapters (`6h`)
- [ ] W6: Complete final 50-question pre-pilot quality audit (`1d`)

## Coach Ops

- [ ] W4: Define coach call SOP (30-min structure + note-taking template) (`4h`)
- [ ] W5: Configure coach availability and scheduling rules (`6h`)
- [ ] W5: Test one full coach booking and completion lifecycle (`4h`)
- [ ] W6: Prepare support runbook (top errors and resolution paths) (`6h`)
- [ ] W6: Onboard 2 pilot coaching centers in partner admin (`1d`)
- [ ] W6: Import/create 100 student accounts and validate first login success (`1d`)

---

## Sprint-Level Definition of Done

### W1 Foundation

- Local + cloud environments run successfully
- Authenticated user can access protected dashboard routes

### W2 Practice Flow

- Student can complete a 20-question session and see score summary
- Attempt rows are persisted and queryable per student

### W3-W4 AI and Weak Areas

- Wrong answers return explanation in selected language within target latency
- Weak chapter ranking updates after new attempts

### W5 Operations

- Partner admin can onboard students without developer intervention
- At least one coach session can be booked and marked complete

### W6 Payments and Hardening

- Payment success updates student access state
- App remains usable in low-connectivity conditions for cached content

---

## Quality Gates (Must Pass Before Pilot)

- [ ] Dev: Security checks validate row-level access for student and partner-admin routes (`4h`)
- [ ] Dev: Performance validation (API p95 < 400 ms non-AI; AI explanation p95 < 6 s) (`6h`)
- [ ] Dev: Data integrity guard against duplicate attempts on rapid double-submit (`3h`)
- [ ] Dev: Retry/backoff handling for Gemini API transient failures (`3h`)
- [ ] Content: 50-question manual quality audit signed off (`1d`)

---

## Pilot Readiness Checklist

- [ ] Founder: Go/No-Go review with quality gate evidence (`2h`)
- [ ] Coach Ops: 2 coaching centers configured as partner accounts (`1d`)
- [ ] Coach Ops: 100 student accounts created/imported (`1d`)
- [ ] Coach Ops: Support runbook prepared (`6h`)
- [ ] Dev: Daily dashboard for attempts, active students, and AI error rate (`6h`)
- [ ] Founder: Final dry run completed and documented (`1d`)

---

## Out of Scope for MVP

- Native iOS/Android app
- Multi-exam support (JEE/UPSC/CAT/SSC/TNPSC)
- Full adaptive difficulty model training pipeline
- Long-form AI study plans
- 14-language rollout
