# W1 Supabase Setup and Verification

This runbook closes the remaining W1 foundation setup for environment configuration and validation.

## 1) Environment Templates

Use these templates at repo root:

- `.env.development.example`
- `.env.production.example`

Suggested workflow:

1. Copy `.env.development.example` to `.env` for local development.
2. Fill local Supabase values (`SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_JWT_SECRET`).
3. Keep production values in your deployment platform secrets store, based on `.env.production.example`.
4. Do not commit real credentials.

## 2) Supabase Project Setup (Dev and Prod)

Repeat these steps once for `dev` and once for `prod`.

1. Create Supabase project.
2. In project API settings, capture:
   - `Project URL` -> `SUPABASE_URL`
   - `anon` key -> `SUPABASE_ANON_KEY`
   - `service_role` key -> `SUPABASE_SERVICE_ROLE_KEY`
   - `JWT secret` -> `SUPABASE_JWT_SECRET`
3. Apply migrations from `supabase/migrations` in order.
4. Verify custom access token hook migration (`20260522_0002_custom_access_token_hook.sql`) is active.

## 3) Foundation Validation Checklist

W1 is considered validated in development when all are true:

- API health endpoint responds on `GET /health`.
- API auth rejects missing token (`GET /v1/me` -> 401).
- API RBAC works for student/admin/coach routes.
- Web protected routes redirect guests to `/login`.
- Web role-based restrictions redirect unauthorized users from `/institute/onboarding`.

## 4) Automated Verification Command

Run both services in one terminal:

```powershell
npm.cmd run dev
```

Run verification in another terminal:

```powershell
node scripts/verify-w1.mjs
```

Optional overrides:

- `W1_API_BASE_URL` (default `http://localhost:8787`)
- `W1_WEB_BASE_URL` (default `http://localhost:3000`)

Example:

```powershell
$env:W1_API_BASE_URL="http://localhost:8787"
$env:W1_WEB_BASE_URL="http://localhost:3000"
node scripts/verify-w1.mjs
```

## 5) Exit Criteria Mapping

This runbook and verifier directly support:

- W1 Dev: project/env configuration and auth-protected route validation.
- W1 Acceptance: "Foundation setup completed and validated in dev".
