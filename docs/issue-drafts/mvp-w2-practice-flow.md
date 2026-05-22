# [MVP][W2][Dev+Content+Founder] Question Bank and Practice Flow

## Summary

Deliver a complete student practice loop backed by a seeded NEET question bank.

## Owner

- [x] Founder
- [x] Dev
- [x] Content
- [ ] Coach Ops

## Sprint Week

- [ ] W1 Foundation
- [x] W2 Practice Flow
- [ ] W3 AI Integration
- [ ] W4 Weak Area and QA
- [ ] W5 Coach and Partner Ops
- [ ] W6 Payments and Hardening

## Effort Estimate

- Planned effort: 9d
- Actual effort (fill on close): __h or __d

## Checklist Mapping

Reference: docs/mvp-build-checklist.md

- [ ] Founder: Approve NEET content quality rubric for 500-question seed (4h)
- [x] Dev: Build question fetch API with subject/chapter/difficulty filters (6h)
- [x] Dev: Build attempt submission API and correctness evaluation (6h)
- [x] Dev: Persist per-attempt telemetry (4h)
- [x] Dev: Build student practice UI and score summary flow (1.5d)
- [ ] Content: Seed 500 validated NEET questions with chapter/difficulty tags (3d)
- [ ] Content: QA sample of 50 questions for answer-key and explanation readiness (1d)

## Acceptance Criteria

- [x] Student can complete a 20-question session end-to-end
- [x] Attempt rows are queryable per student
- [ ] Seed content quality threshold is signed off
- [x] Documentation updated if applicable

## Validation Notes

- W2 runbook: `docs/w2-practice-verification.md`
- Automated verifier: `npm.cmd run verify:w2` (API filters + attempt telemetry/query)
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
