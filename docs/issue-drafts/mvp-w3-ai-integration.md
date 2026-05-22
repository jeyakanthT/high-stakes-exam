# [MVP][W3][Dev+Content+Founder] AI Explanation Integration

## Summary

Ship wrong-answer AI explanations with quality guardrails and cost controls.

## Owner

- [x] Founder
- [x] Dev
- [x] Content
- [ ] Coach Ops

## Sprint Week

- [ ] W1 Foundation
- [ ] W2 Practice Flow
- [x] W3 AI Integration
- [ ] W4 Weak Area and QA
- [ ] W5 Coach and Partner Ops
- [ ] W6 Payments and Hardening

## Effort Estimate

- Planned effort: 5d
- Actual effort (fill on close): __h or __d

## Checklist Mapping

Reference: docs/mvp-build-checklist.md

- [x] Dev: Integrate Gemini API for wrong-answer explanations (1d)
- [x] Dev: Add explanation prompt template with exam/chapter/language context (4h)
- [x] Dev: Add explanation cache to reduce token spend (6h)
- [ ] Content: Review 100 AI-generated explanations and mark pass/fail (1d)
- [ ] Founder: Review explanation quality samples in en and sign off release bar (4h)

## Acceptance Criteria

- [ ] Wrong answers return explanations in selected language
- [ ] Explanation latency and response quality meet release bar
- [ ] Caching is in place for duplicate requests
- [x] Documentation updated if applicable

## Validation Notes

- W3 latency evidence: PASS via npm.cmd run verify:w3-latency at 2026-05-22T14:54:41.993Z (attempts=20, p95=3.24ms, avg=2.59ms, min=1.63ms, max=9.51ms, budget=6000ms, sources={"seed":0,"gemini":0,"cache":0,"fallback":20,"unknown":0}).

- W3 automated evidence: PASS via npm.cmd run verify:w3 at 2026-05-22T14:50:52.119Z (fallback, gemini, cache assertions).
- API scaffold files: `apps/api/src/ai/gemini-client.ts`, `apps/api/src/ai/prompt-builder.ts`, `apps/api/src/ai/explanation-cache.ts`, `apps/api/src/ai/explanation-service.ts`
- Runtime smoke test: `POST /v1/practice/attempts` returns `explanation_source` (`gemini`, `cache`, or `fallback`).

## Dependencies

- W2 practice flow complete

## Out of Scope Reminder

Do not expand this issue into:

- Native iOS/Android app
- Multi-exam support (JEE/UPSC/CAT/SSC/TNPSC)
- Full adaptive difficulty model training pipeline
- Long-form AI study plans
- 14-language rollout
