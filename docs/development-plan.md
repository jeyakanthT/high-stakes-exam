# Complete Development Plan

This plan converts strategy into execution for the NEET-first build, pilot, and scale cycle.

Primary references:

- `roadmap.md` for year-by-year business milestones
- `product-architecture.md` for system design and stack choices
- `mvp-build-checklist.md` for sprint-level MVP implementation tasks

---

## 1) Objectives and Success Metrics

## Product Objectives (Year 1)

- Launch NEET-only MVP for Tamil Nadu coaching centers
- Deliver measurable score improvement through AI + coach workflow
- Convert pilot centers into paid recurring contracts

## Business Targets (2026)

- Q2: 2 pilot centers, 100 students onboarded
- Q3: 3 centers, 250-300 paying students, INR 3.75L-7.5L MRR
- Q4: 400+ students, INR 6L-10L MRR

## Product Health KPIs

- Student weekly active rate: > 70%
- Questions answered/student/week: > 50
- Wrong-answer explanation latency (p95): < 6 sec
- Coach call completion rate: > 85%
- Partner center churn (monthly): 0% in year 1

---

## 2) Scope Boundaries

## In Scope (MVP)

- NEET only
- Languages: English at launch; Tamil by week 6
- Web-first PWA
- Wrong-answer explanations + weak chapter tracking
- Coach scheduling and partner admin basics
- Razorpay integration

## Out of Scope (MVP)

- Native iOS/Android app
- Multi-exam support (JEE/UPSC/CAT/SSC/TNPSC)
- Full adaptive difficulty model training pipeline
- Long-form AI study plans
- 14-language rollout

---

## 3) Team and Ownership Model

## Core Team

- Founder: scope, quality gates, pilot success decisions
- Dev: full-stack implementation, reliability, performance, security
- Content: question bank quality and AI explanation QA
- Coach Ops: coach process, partner onboarding, support runbook

## Delivery Cadence

- Default mode: weekly sprint cycle (W1-W6 for MVP)
- Flexible mode: work-session execution (no fixed day requirement)

## Flexible Mode (Work When Free)

Use this if you cannot commit to fixed weekly schedules.

Session start routine:

1. Check available time now: 30 min, 60 min, 2+ hours
2. Pick only unblocked tasks from `mvp-build-checklist.md`
3. Prioritize by this order:
	 - Production blockers
	 - Pilot-readiness items
	 - Quality gates
	 - Feature improvements
4. Work one task only until done or clear partial checkpoint
5. Log progress and the exact next action before stopping

Task selection by available time:

- 30-45 min: reviews, QA checks, bug triage, docs updates, prompt tuning
- 60-90 min: API endpoint, UI screen chunk, integration step, test case batch
- 2-4 hours: end-to-end feature slice, payment flow, dashboard module, release hardening

Progress unit:

- Track completion by milestone gates, not by calendar date.
- Milestone order remains fixed:
	1. Foundation
	2. Practice Flow
	3. AI + Weak Areas
	4. Coach + Partner Ops
	5. Payments + Hardening

## Governance Artifacts

- Single source: `mvp-build-checklist.md`
- Execution units: GitHub issues (sprint and role-specific drafts)
- Session status log: completed items, next item, blockers, KPI trend

---

## 4) End-to-End Delivery Roadmap

## Phase A: MVP Build (6 Weeks)

- Week 1: foundation setup (auth, schema, API, app shell)
- Week 2: practice loop + 500-question seed
- Week 3-4: AI explanations + weak-area analytics
- Week 5: coach and partner operations
- Week 6: payments, hardening, quality gates

Exit criteria:

- 100 pilot students can use app without critical blockers
- Performance and quality gates passed
- Pilot readiness checklist completed

## Phase B: Pilot Execution (8-10 Weeks)

- Onboard 2 centers and 100 students
- Run 4 full-length mocks
- Operate weekly coach calls and gather outcome logs
- Track activation, retention, score improvement, and AI quality

Exit criteria:

- Measurable mock score improvement trend
- Pilot-to-paid conversion signal from partner centers
- Clear top-10 backlog for revenue phase

## Phase C: Revenue and Consolidation (Q3-Q4 2026)

- Scale to 3 centers and 250-300 paying students in Q3
- Grow to 400+ students by Q4
- Expand NEET content toward 10,000+ questions
- Improve margin by reducing avoidable AI token usage via cache/routing

Exit criteria:

- Stable MRR growth and partner retention
- Operational playbook repeatable across new centers
- JEE content build can begin without destabilizing NEET quality

---

## 5) Technical Delivery Plan

## Architecture Build Sequence

1. Data + auth foundation (Supabase, RBAC, schema)
2. API contracts for practice and attempts
3. Student practice UX
4. AI explanation service with prompt + cache
5. Weak chapter computation and dashboards
6. Coach/partner operations modules
7. Payment flows and webhooks
8. Reliability and observability hardening

## Environments

- `dev`: active feature development
- `staging`: integration + QA + pilot rehearsal
- `prod`: pilot and paying center traffic

## CI/CD Expectations

- Pull request checks: lint, type-check, tests
- Preview deployments for every PR
- Controlled promotion: `dev` -> `staging` -> `prod`
- Rollback plan documented per release

## Definition of Ready (Engineering)

- Clear issue description and acceptance criteria
- API contract and data model impact defined
- Owner assigned and effort estimate set

## Definition of Done (Engineering)

- Feature implemented and tested
- Error states and fallbacks handled
- Analytics event added where relevant
- Docs updated and rollout risk noted

---

## 6) Quality, Security, and Reliability Plan

## Test Strategy

- Unit tests: scoring logic, weak-area calculations, role checks
- Integration tests: auth -> attempt -> explanation -> dashboard flow
- E2E smoke tests: student, partner-admin, coach booking, payments
- Content QA: 50-question audits at pre-pilot and pilot checkpoints

## Security Controls

- Enforce row-level access by role
- Verify Razorpay webhook signatures
- Rate-limit AI explanation endpoints
- Audit log for partner-admin changes

## Reliability Controls

- Retry/backoff for Gemini transient failures
- Cached explanation fallback for repeated queries
- Duplicate submission protection for attempts
- On-call checklist for pilot period incidents

## SLOs (Pilot)

- Non-AI API p95 latency: < 400 ms
- AI explanation p95 latency: < 6 sec
- Critical bug response time: same business day

---

## 7) Data and Analytics Plan

## Must-Capture Events

- `signup`
- `attempt_start`
- `attempt_submit`
- `wrong_answer_explanation_requested`
- `coach_session_booked`
- `payment_success`

## Weekly Operating Dashboard

- Active students (daily and weekly)
- Attempts per student
- Explanation latency and error rate
- Weak chapter distribution trends
- Coach completion rate
- Payment conversion and failure rates

## Decision Rhythm

- Weekly: backlog reprioritization from usage and quality signals
- Monthly: center-level retention and revenue review
- Quarterly: go/no-go on next exam expansion milestones

---

## 8) Content and Coach Ops Plan

## Content Track

- Build 500-question seed for MVP with chapter/difficulty tags
- Expand bank by analyzing weak-area trends and demand clusters
- Maintain quality rubric and periodic audits

## Coach Ops Track

- Define 30-minute call SOP
- Implement scheduling rules and no-show handling
- Track session outcomes in structured format
- Build support runbook for top pilot issues

---

## 9) Risk Register and Mitigation

| Risk | Impact | Probability | Mitigation |
|---|---|---|---|
| Low AI explanation quality | High | Medium | Content review loop; strict release bar; fallback prompts |
| Slow partner onboarding | High | Medium | CSV import + admin UX simplification; founder-led onboarding first |
| Pilot usage drop-off | High | Medium | Weekly coach engagement; targeted weak-area nudges |
| Payment failures | Medium | Medium | Webhook verification + retry + support SOP |
| Scope creep during MVP | High | High | Enforce out-of-scope checklist in all issues |
| Content accuracy issues | High | Medium | Repeated QA audits and subject-expert sign-off |

---

## 10) Release and Rollout Plan

## Pre-Pilot Release Checklist

- Quality gates passed
- Pilot readiness checklist complete
- Metrics dashboard live
- Support runbook validated
- Founder go/no-go decision logged

## Pilot Rollout Steps

1. Onboard centers and import student accounts
2. Enable limited release with close monitoring
3. Run first mock and coach cycle
4. Resolve top blockers within 48 hours
5. Execute weekly retrospective and backlog updates

## Post-Pilot Transition

- Convert successful centers to paid contracts
- Prioritize conversion blockers and reliability debt
- Prepare Q3 scale backlog and staffing plan

---

## 11) Staffing and Capacity Plan

## Current Team Capacity (MVP)

- 1 full-stack dev
- 1 NEET content lead (plus reviewer support)
- Founder (product + partner + execution)
- Part-time coach pool setup by late MVP/pilot

## Hiring Triggers

- Add full-time ops/product manager when > 3 active centers
- Add second dev when roadmap contains parallel exam build + NEET scale work
- Add content editor when question production lag exceeds 2 weeks

---

## 12) Working Model and Artifacts

## Required Weekly Artifacts

- Sprint board status by owner
- KPI snapshot and deltas
- Blocker log with owner and ETA
- Risks added/closed this week

## Primary Documents

- Strategy and timeline: `roadmap.md`
- Build execution: `mvp-build-checklist.md`
- Technical implementation: `product-architecture.md`
- This execution blueprint: `development-plan.md`
