# [MVP][W1][Dev-only] W1 Foundation

## Summary

Establish backend, auth, data model, and web app foundation.

## Owner

- [ ] Founder
- [x] Dev
- [ ] Content
- [ ] Coach Ops

## Sprint Week

- [x] W1 Foundation
- [ ] W2 Practice Flow
- [ ] W3 AI Integration
- [ ] W4 Weak Area and QA
- [ ] W5 Coach and Partner Ops
- [ ] W6 Payments and Hardening

## Effort Estimate

- Planned effort: 5d
- Actual effort (fill on close): __h or __d

## Checklist Mapping

Reference: docs/mvp-build-checklist.md

- [x] Create Supabase project and configure dev/prod environments (6h)
- [x] Enable Auth and RBAC roles (student, admin, coach) (6h)
- [x] Create DB schema (students, questions, attempts, weak_areas, coach_sessions, payments) (1d)
- [x] Set up API service with health check and auth middleware (1d)
- [x] Set up Next.js app shell with protected routes (1d)

## Acceptance Criteria

- [x] Protected routes and auth flow work in dev
- [x] Documentation updated if applicable
- [ ] Owner sign-off completed

## Validation Notes

- Runbook and verification script: `docs/w1-supabase-setup-and-verification.md`
- Automated verifier result: `11/11` checks passed via `npm.cmd run verify:w1`

## Dependencies

- None

## Out of Scope Reminder

Do not expand this issue into:

- Native iOS/Android app
- Multi-exam support (JEE/UPSC/CAT/SSC/TNPSC)
- Full adaptive difficulty model training pipeline
- Long-form AI study plans
- 14-language rollout
