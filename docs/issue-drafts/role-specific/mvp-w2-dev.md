# [MVP][W2][Dev-only] W2 Practice Flow

## Summary

Deliver complete student practice flow with tracked attempts.

## Owner

- [ ] Founder
- [x] Dev
- [ ] Content
- [ ] Coach Ops

## Sprint Week

- [ ] W1 Foundation
- [x] W2 Practice Flow
- [ ] W3 AI Integration
- [ ] W4 Weak Area and QA
- [ ] W5 Coach and Partner Ops
- [ ] W6 Payments and Hardening

## Effort Estimate

- Planned effort: 3.5d
- Actual effort (fill on close): __h or __d

## Checklist Mapping

Reference: docs/mvp-build-checklist.md

- [x] Build question fetch API with subject/chapter/difficulty filters (6h)
- [x] Build attempt submission API and correctness evaluation (6h)
- [x] Persist per-attempt telemetry (4h)
- [x] Build student practice UI and score summary flow (1.5d)

## Acceptance Criteria

- [x] Student can complete 20-question session and view score
- [x] Documentation updated if applicable
- [ ] Owner sign-off completed

## Validation Notes

- W2 runbook: `docs/w2-practice-verification.md`
- Automated verifier: `npm.cmd run verify:w2`
- Queryable-attempt evidence: `verify:w2` includes telemetry write + readback from `GET /v1/practice/attempts?limit=5`
- Manual UI check completed on local web flow: `/login` -> `/practice/session?subject=physics` -> score summary with `Attempted: 20`

## Dependencies

- W1 foundation complete

## Out of Scope Reminder

Do not expand this issue into:

- Native iOS/Android app
- Multi-exam support (JEE/UPSC/CAT/SSC/TNPSC)
- Full adaptive difficulty model training pipeline
- Long-form AI study plans
- 14-language rollout
