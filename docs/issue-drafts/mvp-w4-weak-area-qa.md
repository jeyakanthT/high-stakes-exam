# [MVP][W4][Dev+Content+CoachOps] Weak Area Tracking and QA

## Summary

Implement weak chapter analytics, validate quality, and establish coach call SOP.

## Owner

- [ ] Founder
- [x] Dev
- [x] Content
- [x] Coach Ops

## Sprint Week

- [ ] W1 Foundation
- [ ] W2 Practice Flow
- [ ] W3 AI Integration
- [x] W4 Weak Area and QA
- [ ] W5 Coach and Partner Ops
- [ ] W6 Payments and Hardening

## Effort Estimate

- Planned effort: 4d
- Actual effort (fill on close): __h or __d

## Checklist Mapping

Reference: docs/mvp-build-checklist.md

- [x] Dev: Implement weak chapter calculator with 7-day trend (6h)
- [x] Dev: Add weak chapter dashboard widgets (6h)
- [x] Content: Sign off weak-chapter mapping accuracy for top 10 chapters (6h)
- [x] Coach Ops: Define coach call SOP and notes template (4h)

## Acceptance Criteria

- [x] Weak chapter ranking updates after each new attempt
- [x] Top 3 weak areas are visible on student dashboard
- [x] Coach SOP is documented and usable
- [x] Documentation updated if applicable

## Validation Notes

- W4 automated evidence: PASS via npm.cmd run verify:w4 at 2026-05-22T15:22:54.210Z (target=physics:Laws of Motion, before=28, after=29, top_limit=3, total_after=4).

- API endpoint added: `GET /v1/weak-areas?limit=3`.
- Dashboard now renders W4 `Top 3 Focus Areas` widget from API data.
- Content sign-off doc: `docs/w4-content-signoff.md`.
- Coach SOP doc: `docs/w4-coach-sop.md`.

## Dependencies

- W3 AI explanation integration complete

## Out of Scope Reminder

Do not expand this issue into:

- Native iOS/Android app
- Multi-exam support (JEE/UPSC/CAT/SSC/TNPSC)
- Full adaptive difficulty model training pipeline
- Long-form AI study plans
- 14-language rollout
