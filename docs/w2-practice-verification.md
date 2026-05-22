# W2 Practice Verification

This document verifies the W2 dev scope for practice flow and telemetry.

## Scope Covered

- Question fetch with `subject`, `chapter`, and `difficulty` filters
- Attempt submission with correctness evaluation
- Per-attempt telemetry persistence (`time_ms`, `chapter`, timestamps)
- Querying attempts per student

## Preconditions

1. API server is running on `http://localhost:8787`.
2. Seed data is available in local DB (`apps/api/src/db.ts` bootstrap).

## Automated Verification

Run:

```powershell
npm.cmd run verify:w2
```

Optional API override:

```powershell
$env:W2_API_BASE_URL="http://localhost:8787"
npm.cmd run verify:w2
```

The verifier script is:

- `scripts/verify-w2.mjs`

## Manual UI Check (20-question session)

1. Start web app and API.
2. Login as student.
3. Open `/practice/session?subject=physics`.
4. Verify the progress indicator reaches `Q20 / 20` before completion.
5. Submit final answer and confirm score summary is shown.

## Acceptance Mapping

Supports W2 dev acceptance:

- "Student can complete 20-question session and view score" (manual UI check)
- "Attempt rows are queryable per student" (automated verifier)
