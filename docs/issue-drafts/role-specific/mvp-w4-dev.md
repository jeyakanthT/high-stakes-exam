# [MVP][W4][Dev-only] W4 Weak Area and QA

## Summary

Implement weak-area analytics and student visibility.

## Owner

- [ ] Founder
- [x] Dev
- [ ] Content
- [ ] Coach Ops

## Sprint Week

- [ ] W1 Foundation
- [ ] W2 Practice Flow
- [ ] W3 AI Integration
- [x] W4 Weak Area and QA
- [ ] W5 Coach and Partner Ops
- [ ] W6 Payments and Hardening

## Effort Estimate

- Planned effort: 1.5d
- Actual effort (fill on close): __h or __d

## Checklist Mapping

Reference: docs/mvp-build-checklist.md

- [x] Implement weak chapter calculator with 7-day trend (6h)
- [x] Add weak chapter dashboard widgets (6h)

## Acceptance Criteria

- [x] Top weak chapters update after new attempts
- [x] Documentation updated if applicable
- [ ] Owner sign-off completed

## Validation Notes

- W4 automated evidence: PASS via npm.cmd run verify:w4 at 2026-05-22T15:22:54.210Z (target=physics:Laws of Motion, before=28, after=29, top_limit=3, total_after=4).

- API endpoint added: `GET /v1/weak-areas?limit=3`.
- Dashboard now renders W4 `Top 3 Focus Areas` widget from API data.
- Added score-band badge for `last_attempt_score` on dashboard weak-area cards.

## Dependencies

- W3 AI explanation integration complete

## Out of Scope Reminder

Do not expand this issue into:

- Native iOS/Android app
- Multi-exam support (JEE/UPSC/CAT/SSC/TNPSC)
- Full adaptive difficulty model training pipeline
- Long-form AI study plans
- 14-language rollout
