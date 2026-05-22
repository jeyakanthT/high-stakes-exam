# [MVP][W1][Founder+Dev+Content] Foundation Setup

## Summary

Establish MVP technical foundation, scope lock, and initial NEET content plan.

## Owner

- [x] Founder
- [x] Dev
- [x] Content
- [ ] Coach Ops

## Sprint Week

- [x] W1 Foundation
- [ ] W2 Practice Flow
- [ ] W3 AI Integration
- [ ] W4 Weak Area and QA
- [ ] W5 Coach and Partner Ops
- [ ] W6 Payments and Hardening

## Effort Estimate

- Planned effort: 8d
- Actual effort (fill on close): __h or __d

## Checklist Mapping

Reference: docs/mvp-build-checklist.md

- [ ] Founder: Finalize MVP scope lock and publish v1 backlog (4h)
- [ ] Founder: Confirm pilot targets and success metrics (6h)
- [x] Dev: Create Supabase project and configure dev/prod environments (6h)
- [x] Dev: Enable Auth and RBAC roles (6h)
- [x] Dev: Create core DB schema (1d)
- [x] Dev: Set up API service with health check and auth middleware (1d)
- [x] Dev: Set up Next.js app shell with protected routes (1d)
- [ ] Content: Prepare chapter coverage plan for 500 NEET seed questions (6h)

## Acceptance Criteria

- [x] Foundation setup completed and validated in dev
- [x] Authenticated users can access protected dashboard routes
- [ ] Scope and pilot metric sign-off recorded
- [x] Documentation updated if applicable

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
