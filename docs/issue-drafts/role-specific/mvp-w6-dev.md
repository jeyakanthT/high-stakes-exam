# [MVP][W6][Dev-only] W6 Payments and Hardening

## Summary

Complete payments, hardening, reliability, and pilot dashboards.

## Owner

- [ ] Founder
- [x] Dev
- [ ] Content
- [ ] Coach Ops

## Sprint Week

- [ ] W1 Foundation
- [ ] W2 Practice Flow
- [ ] W3 AI Integration
- [ ] W4 Weak Area and QA
- [ ] W5 Coach and Partner Ops
- [x] W6 Payments and Hardening

## Effort Estimate

- Planned effort: 5.5d
- Actual effort (fill on close): __h or __d

## Checklist Mapping

Reference: docs/mvp-build-checklist.md

- [x] Integrate Razorpay checkout in test mode (1d)
- [x] Verify webhook signature and payment state transitions (6h)
- [ ] Enable PWA install and offline cache for recent 50 questions (1d)
- [x] Add error boundaries and fallback UI for API/AI failures (4h)
- [x] Add analytics events (signup, attempt_start, attempt_submit, payment_success) (4h)
- [ ] Security checks for row-level access (4h)
- [ ] Performance validation against p95 targets (6h)
- [x] Duplicate submit guard for attempts (3h)
- [x] Retry/backoff handling for Gemini API transient failures (3h)
- [ ] Create daily dashboard for attempts, active students, and AI error rate (6h)

## Validation Notes

- Added duplicate-submit guard in API route `POST /v1/practice/attempts`:
	- Checks for a recent attempt from the same student and question within a 5-second window.
	- If the same `selected_option` is submitted again in that window, returns `409` with `duplicate_attempt` metadata.
- Added DB helper in `apps/api/src/attempts.ts`:
	- `findRecentAttempt(studentId, questionId, withinSeconds)`
	- Query uses SQLite time-window filter against `created_at`.
- Type validation: PASS via `npm.cmd --prefix apps/api run typecheck`.
- Added transient-failure retry with exponential backoff for Gemini generation:
	- `apps/api/src/ai/gemini-client.ts` now classifies transient conditions via `GeminiApiError`:
		- timeout/abort
		- network fetch failures
		- HTTP 408, 429, and 5xx
	- `apps/api/src/ai/explanation-service.ts` now retries transient failures with capped exponential backoff:
		- max retries: 3
		- base delay: 250ms
		- cap: 2000ms
		- jitter: small random spread per retry
	- Non-transient Gemini failures continue to fallback explanation immediately.
- Added web error-boundary and fallback UX for API/AI disruptions:
	- Global App Router boundary: `apps/web/app/error.tsx`
	- Practice session route boundary: `apps/web/app/practice/session/error.tsx`
	- Practice client fallback improvements in `apps/web/components/practice/PracticeSession.tsx`:
		- clearer user-facing messages for question load and attempt submit failures
		- recovery actions (`Retry`, `Back To Subjects`)
		- submit-failure unlock fix (clears selected option so retry is possible)
- Web type validation: PASS via `npm.cmd --prefix apps/web run typecheck`.
- Added analytics event pipeline for W6 instrumentation:
	- API storage table: `analytics_events` in `apps/api/src/db.ts`
	- API ingestion endpoint: `POST /v1/analytics/events` in `apps/api/src/index.ts`
	- Web proxy endpoint: `POST /api/analytics/events` in `apps/web/app/api/analytics/events/route.ts`
- Wired required events:
	- `signup`: emitted from `apps/web/app/api/auth/login/route.ts` and `apps/web/app/api/auth/superadmin-login/route.ts`
	- `attempt_start`: emitted when practice questions successfully load in `apps/web/components/practice/PracticeSession.tsx`
	- `attempt_submit`: emitted on successful attempt submit in `apps/web/components/practice/PracticeSession.tsx`
	- `payment_success`: emitted via `apps/web/app/api/payments/success/route.ts` (Razorpay success integration target)
- Type validation for analytics slice:
	- API: PASS via `npm.cmd --prefix apps/api run typecheck`
	- Web: PASS via `npm.cmd --prefix apps/web run typecheck`
- Implemented Razorpay checkout + verified webhook settlement path:
	- API order endpoint: `POST /v1/payments/checkout` in `apps/api/src/index.ts`
		- Calls Razorpay Orders API using test credentials (`RAZORPAY_KEY_ID` + `RAZORPAY_KEY_SECRET`)
		- Persists pending order metadata in new `payments` table (`apps/api/src/db.ts`, `apps/api/src/payments.ts`)
	- API webhook endpoint: `POST /v1/payments/webhook` in `apps/api/src/index.ts`
		- Verifies `x-razorpay-signature` with HMAC SHA256 against `RAZORPAY_WEBHOOK_SECRET` (`apps/api/src/razorpay.ts`)
		- Applies monotonic order state transitions (`created`/`authorized`/`failed`/`captured`) so stale retries cannot roll back a captured payment
		- Emits `payment_success` analytics only when transition becomes `captured`
		- Analytics persistence failures are now caught and logged so webhook acknowledgement stays non-fatal after settlement
	- Web checkout launch path:
		- Proxy endpoint: `POST /api/payments/checkout` in `apps/web/app/api/payments/checkout/route.ts`
		- UI sandbox page: `apps/web/app/dashboard/payments/page.tsx`
		- Checkout launcher component: `apps/web/components/payments/RazorpayCheckoutPanel.tsx`
- Deprecated placeholder payment success analytics endpoint:
	- `apps/web/app/api/payments/success/route.ts` now returns `410 Gone` and no longer emits analytics

## Advanced Concept (W6+ Hardening Track)

Use this section for post-checklist hardening that improves production safety without expanding product scope.

### 1) Payment Idempotency and Replay Protection

- [x] Add idempotency key support for checkout request path (`POST /v1/payments/checkout`)
- [x] Persist processed webhook event IDs and reject duplicate settlement processing
- [x] Add tests for duplicate webhook deliveries and out-of-order status events

### 2) Security Access Validation

- [x] Add endpoint-level authorization matrix tests for student, coach, admin, superadmin
- [x] Verify all student-scoped read/write routes reject cross-student access
- [x] Verify all partner-scoped routes enforce institute boundary checks

### 3) Performance and Reliability SLO Validation

- [x] Measure p95 for attempt submit, question fetch, and weak-area fetch under representative local load
- [x] Measure Gemini retry path latency and error budget impact during transient failure bursts
- [x] Record pass/fail against MVP targets with command output evidence in this issue

### 4) Daily Operations Dashboard (Pilot Runtime)

- [x] Add API endpoint for daily aggregates: attempts, active_students, ai_error_rate, payment_success_count
- [x] Add web dashboard widget/page for daily trend snapshots and anomaly flags
- [x] Add minimal alert thresholds (for example, AI error rate > 5%) with operator notes

Operator threshold notes (pilot defaults):
- AI error-rate warning threshold: > 5% for a day
- AI error-rate critical threshold: >= 10% for a day
- Warning action: monitor Gemini transient failures, retry-path latency, and fallback mix for 24h
- Critical action: investigate provider outage/errors, verify retry config, and communicate degraded AI behavior to ops

### Evidence Log (to fill as work is done)

- W6 gemini burst evidence: PASS via npm.cmd run verify:w6-gemini-burst at 2026-05-22T16:31:17.429Z (attempts=20, p95=2023.68ms, avg=1950.72ms, min=1807.26ms, max=2037.29ms, latency_budget=6000ms, api_error_rate_pct=0, error_budget_pct=1, fallback_rate_pct=100, sources={"seed":0,"gemini":0,"cache":0,"fallback":20,"unknown":0}).

- W6 daily ops evidence: PASS via npm.cmd run verify:w6-dashboard at 2026-05-22T16:55:45.625Z (api=http://localhost:8792, days=7, ai_error_threshold_pct=5, checks_passed=5, checks_failed=0).

- W6 p95 evidence: PASS via npm.cmd run verify:w6-perf at 2026-05-22T16:24:33.709Z (budget=400ms, attempts=40, question_fetch={p95:2.29,avg:1.39,min:0.82,max:5.31}, attempt_submit={p95:2.02,avg:1.56,min:0.96,max:9.05,sources:{"seed":11,"gemini":0,"cache":0,"fallback":29,"unknown":0}}, weak_areas_fetch={p95:2.33,avg:1.87,min:1.3,max:13.17}).

- `YYYY-MM-DD`: idempotency + replay tests -> PASS/FAIL (attach command + summary)
- `YYYY-MM-DD`: auth boundary matrix -> PASS/FAIL (attach command + summary)
- `YYYY-MM-DD`: p95 + reliability measurements -> PASS/FAIL (attach command + summary)
- `YYYY-MM-DD`: dashboard live data validation -> PASS/FAIL (attach screenshots/queries)

- 2026-05-22: idempotency + replay tests -> PASS via `npm.cmd run verify:w6` (checkout idempotency replay, duplicate webhook event suppression, stale authorized-after-captured transition ignored).
- 2026-05-22: auth boundary matrix -> PASS via `npm.cmd run verify:w6-authz` (role matrix for student/coach/admin/superadmin, student-token scoped attempt reads/writes, admin institute lock, superadmin targeted institute access).
- 2026-05-22: gemini transient-burst latency/error-budget -> PASS via `npm.cmd run verify:w6-gemini-burst` (p95=2023.68ms <= 6000ms, api_error_rate=0% <= 1%, fallback_rate=100% under transient burst).
- 2026-05-22: daily ops endpoint + widget thresholds -> PASS via API smoke test + web typecheck (daily aggregates route responds 200 with expected shape; dashboard + operations page wired with anomaly flags and threshold notes).

## Acceptance Criteria

- [ ] Payment, reliability, and quality gates are complete with evidence
- [ ] Documentation updated if applicable
- [ ] Owner sign-off completed

## Dependencies

- W5 coach and partner operations complete

## Out of Scope Reminder

Do not expand this issue into:

- Native iOS/Android app
- Multi-exam support (JEE/UPSC/CAT/SSC/TNPSC)
- Full adaptive difficulty model training pipeline
- Long-form AI study plans
- 14-language rollout
