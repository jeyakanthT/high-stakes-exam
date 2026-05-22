# [MVP][W5][Dev-only] W5 Coach and Partner Ops

## Summary

Enable coach operations and partner self-serve onboarding.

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
- [x] W5 Coach and Partner Ops
- [ ] W6 Payments and Hardening

## Effort Estimate

- Planned effort: 4d
- Actual effort (fill on close): __h or __d

## Checklist Mapping

Reference: docs/mvp-build-checklist.md

- [x] Build coach scheduling page (Calendly or Google Calendar integration) (1d)
- [x] Add coach_sessions CRUD and completion status (6h)
- [x] Build partner admin panel for add/import/progress (1.5d)
- [x] Add audit log for partner-admin actions (4h)

## Acceptance Criteria

- [ ] Partner admin onboarding and coach sessions are operational
- [ ] Documentation updated if applicable
- [ ] Owner sign-off completed

## Dependencies

- W4 weak area and QA complete

## Validation Notes

- Implemented coach session CRUD API in apps/api:
	- `GET /v1/coach/sessions`
	- `GET /v1/coach/sessions/:id`
	- `POST /v1/coach/sessions`
	- `PATCH /v1/coach/sessions/:id`
	- `DELETE /v1/coach/sessions/:id`
- Added completion-state support via `status`: `scheduled`, `completed`, `cancelled`.
- Type validation: PASS via `npm.cmd --prefix apps/api run typecheck`.
- Implemented partner admin students API in apps/api:
	- `GET /v1/partner/students` (scoped listing)
	- `POST /v1/partner/students` (single create)
	- `POST /v1/partner/students/import` (bulk import with per-row failures)
- Runtime smoke test PASS on port 8788 with admin dev token (`dev:alpha:admin:0001`) for create/import/list flows.
- Wired web partner admin panel to new routes:
	- `GET /api/partner/students`
	- `POST /api/partner/students`
	- `POST /api/partner/students/import`
- Updated onboarding UI flow to support add/import/progress from `/institute/onboarding` with live refresh of persisted partner students.
- Web type validation: PASS via `npm.cmd --prefix apps/web run typecheck`.
- Built W5 coach scheduling page and connected to coach sessions API:
	- `/dashboard/coach-sessions` page with create/list/status update/delete flows
	- Web API proxy routes:
		- `GET /api/coach/sessions`
		- `POST /api/coach/sessions`
		- `GET /api/coach/sessions/:id`
		- `PATCH /api/coach/sessions/:id`
		- `DELETE /api/coach/sessions/:id`
- Dashboard card added for coach/admin/superadmin: `Coach Scheduling` -> `/dashboard/coach-sessions`.
- Added API audit logging for partner-admin and coach-session mutations:
	- `POST /v1/partner/students`
	- `POST /v1/partner/students/import`
	- `POST /v1/coach/sessions`
	- `PATCH /v1/coach/sessions/:id`
	- `DELETE /v1/coach/sessions/:id`
- Partner-admin audit actions and payload evidence:
	- Action `partner_student_created` on single add, with metadata keys:
		- `student_user_id`
		- `member_sequence`
		- `source`
	- Action `partner_student_imported` on each imported row, with metadata keys:
		- `row_index`
		- `student_user_id`
		- `member_sequence`
- Audit log schema evidence (SQLite `audit_logs` table):
	- actor fields: `actor_user_id`, `actor_role`, `institute_code`
	- event fields: `action`, `entity_type`, `entity_id`, `metadata_json`, `created_at`
- Added audit retrieval endpoint for admins/superadmins: `GET /v1/partner/audit-logs`.
- Runtime audit smoke test PASS on port 8788: confirmed `partner_student_created` and `coach_session_created` records persisted and returned.

## Out of Scope Reminder

Do not expand this issue into:

- Native iOS/Android app
- Multi-exam support (JEE/UPSC/CAT/SSC/TNPSC)
- Full adaptive difficulty model training pipeline
- Long-form AI study plans
- 14-language rollout
