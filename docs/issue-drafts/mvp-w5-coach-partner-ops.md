# [MVP][W5][Founder+Dev+CoachOps] Coach Scheduling and Partner Operations

## Summary

Enable coach session workflows and partner self-serve onboarding capabilities.

## Owner

- [x] Founder
- [x] Dev
- [ ] Content
- [x] Coach Ops

## Sprint Week

- [ ] W1 Foundation
- [ ] W2 Practice Flow
- [ ] W3 AI Integration
- [ ] W4 Weak Area and QA
- [x] W5 Coach and Partner Ops
- [ ] W6 Payments and Hardening

## Effort Estimate

- Planned effort: 7d
- Actual effort (fill on close): __h or __d

## Checklist Mapping

Reference: docs/mvp-build-checklist.md

- [ ] Founder: Approve partner onboarding flow and CSV format (3h)
- [x] Dev: Build coach scheduling page (Calendly or Google Calendar integration) (1d)
- [x] Dev: Add coach_sessions CRUD and completion status (6h)
- [x] Dev: Build partner admin panel for add/import/progress (1.5d)
- [x] Dev: Add audit log for partner-admin actions (4h)
- [ ] Coach Ops: Configure coach availability and scheduling rules (6h)
- [ ] Coach Ops: Test one complete coach booking lifecycle (4h)

## Acceptance Criteria

- [ ] Partner admin can onboard students without developer intervention
- [ ] Coach session can be booked, tracked, and marked complete
- [ ] CSV import path is verified and approved
- [ ] Documentation updated if applicable

## Validation Notes

- Coach sessions backend CRUD is implemented in API with completion-state transitions.
- Type validation: PASS via `npm.cmd --prefix apps/api run typecheck`.
- Partner admin onboarding add/import/progress flow is wired in web panel using partner students API routes.
- Web type validation: PASS via `npm.cmd --prefix apps/web run typecheck`.
- Coach scheduling UI page is wired and connected to coach sessions CRUD routes via web API proxies.
- API audit logging is implemented for partner-admin and coach-session mutation routes, with admin audit retrieval via `GET /v1/partner/audit-logs`.
- Runtime smoke test PASS on port 8788 confirms audit records are persisted for `partner_student_created` and `coach_session_created` actions.

## Dependencies

- W4 weak area and QA complete

## Out of Scope Reminder

Do not expand this issue into:

- Native iOS/Android app
- Multi-exam support (JEE/UPSC/CAT/SSC/TNPSC)
- Full adaptive difficulty model training pipeline
- Long-form AI study plans
- 14-language rollout
