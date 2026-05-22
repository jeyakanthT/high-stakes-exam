# [MVP][W6][Founder+Dev+Content+CoachOps] Payments, Hardening, and Pilot Readiness

## Summary

Complete payment flow, app hardening, quality gates, and go/no-go pilot readiness checks.

## Owner

- [x] Founder
- [x] Dev
- [x] Content
- [x] Coach Ops

## Sprint Week

- [ ] W1 Foundation
- [ ] W2 Practice Flow
- [ ] W3 AI Integration
- [ ] W4 Weak Area and QA
- [ ] W5 Coach and Partner Ops
- [x] W6 Payments and Hardening

## Effort Estimate

- Planned effort: 10d
- Actual effort (fill on close): __h or __d

## Checklist Mapping

Reference: docs/mvp-build-checklist.md

- [ ] Dev: Integrate Razorpay checkout in test mode (1d)
- [ ] Dev: Verify webhook signature and payment state transitions (6h)
- [ ] Dev: Enable PWA install and offline cache for recent 50 questions (1d)
- [ ] Dev: Add error boundaries and fallback UI for API/AI failures (4h)
- [ ] Dev: Add analytics events (signup, attempt_start, attempt_submit, payment_success) (4h)
- [ ] Dev: Security checks for row-level access (4h)
- [ ] Dev: Performance validation against p95 targets (6h)
- [ ] Dev: Duplicate submit guard for attempts (3h)
- [ ] Dev: Retry/backoff handling for Gemini API transient failures (3h)
- [ ] Content: Complete final 50-question pre-pilot quality audit (1d)
- [ ] Coach Ops: Prepare support runbook (6h)
- [ ] Coach Ops: Onboard 2 coaching centers as partner accounts (1d)
- [ ] Coach Ops: Import/create 100 student accounts and validate first login (1d)
- [ ] Dev: Create daily dashboard for attempts, active students, and AI error rate (6h)
- [ ] Founder: Go/No-Go review with quality gate evidence (2h)
- [ ] Founder: Final dry run completed and documented (1d)

## Acceptance Criteria

- [ ] Payment success updates student access state
- [ ] Offline cached question experience works on low connectivity
- [ ] Quality gates are passed and evidence attached
- [ ] Pilot readiness checklist is complete
- [ ] Documentation updated if applicable

## Dependencies

- W5 coach and partner operations complete

## Out of Scope Reminder

Do not expand this issue into:

- Native iOS/Android app
- Multi-exam support (JEE/UPSC/CAT/SSC/TNPSC)
- Full adaptive difficulty model training pipeline
- Long-form AI study plans
- 14-language rollout
