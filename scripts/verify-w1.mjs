const API_BASE = process.env.W1_API_BASE_URL ?? "http://localhost:8787";
const WEB_BASE = process.env.W1_WEB_BASE_URL ?? "http://localhost:3000";

const SESSION_COOKIE = "hsx_session";

const checks = [];

function addCheck(name, fn) {
  checks.push({ name, fn });
}

function assert(condition, message) {
  if (!condition) {
    throw new Error(message);
  }
}

function makeDevToken(instituteCode, role, memberSequence) {
  return `dev:${instituteCode}:${role}:${memberSequence}`;
}

function makeSessionCookie(role, instituteCode = "demo", memberSequence = "0001") {
  const userId = `${role}${memberSequence}`;
  const email = `${userId}@c${instituteCode}`;
  const payload = {
    userId,
    role,
    instituteCode,
    email,
    memberSequence,
  };
  const encoded = Buffer.from(JSON.stringify(payload)).toString("base64url");
  return `${SESSION_COOKIE}=${encoded}`;
}

async function getJson(url, options = {}) {
  const response = await fetch(url, options);
  let body = null;

  try {
    body = await response.json();
  } catch {
    body = null;
  }

  return { response, body };
}

function isRedirectStatus(status) {
  return [301, 302, 303, 307, 308].includes(status);
}

async function expectRedirect(path, locationSuffix, cookie) {
  const headers = {};
  if (cookie) {
    headers.Cookie = cookie;
  }

  const response = await fetch(`${WEB_BASE}${path}`, {
    method: "GET",
    redirect: "manual",
    headers,
  });

  assert(isRedirectStatus(response.status), `${path} expected redirect status, got ${response.status}`);

  const location = response.headers.get("location") ?? "";
  assert(location.endsWith(locationSuffix), `${path} expected redirect to ${locationSuffix}, got ${location || "<none>"}`);
}

addCheck("API health endpoint is live", async () => {
  const { response, body } = await getJson(`${API_BASE}/health`);
  assert(response.status === 200, `Expected 200, got ${response.status}`);
  assert(body?.status === "ok", "Expected { status: \"ok\" }");
});

addCheck("API rejects unauthenticated /v1/me", async () => {
  const { response } = await getJson(`${API_BASE}/v1/me`);
  assert(response.status === 401, `Expected 401, got ${response.status}`);
});

addCheck("API accepts student dev token on /v1/me", async () => {
  const token = makeDevToken("demo", "student", "0001");
  const { response, body } = await getJson(`${API_BASE}/v1/me`, {
    headers: { Authorization: `Bearer ${token}` },
  });

  assert(response.status === 200, `Expected 200, got ${response.status}`);
  assert(body?.user?.role === "student", `Expected role student, got ${body?.user?.role}`);
});

addCheck("RBAC blocks student from partner route", async () => {
  const token = makeDevToken("demo", "student", "0001");
  const { response } = await getJson(`${API_BASE}/v1/partner/students`, {
    headers: { Authorization: `Bearer ${token}` },
  });

  assert(response.status === 403, `Expected 403, got ${response.status}`);
});

addCheck("RBAC allows admin on partner route", async () => {
  const token = makeDevToken("demo", "admin", "0001");
  const { response } = await getJson(`${API_BASE}/v1/partner/students`, {
    headers: { Authorization: `Bearer ${token}` },
  });

  assert(response.status === 200, `Expected 200, got ${response.status}`);
});

addCheck("RBAC allows coach and blocks admin on coach route", async () => {
  const coachToken = makeDevToken("demo", "coach", "0001");
  const adminToken = makeDevToken("demo", "admin", "0001");

  const coachResponse = await fetch(`${API_BASE}/v1/coach/sessions`, {
    headers: { Authorization: `Bearer ${coachToken}` },
  });
  assert(coachResponse.status === 200, `Coach expected 200, got ${coachResponse.status}`);

  const adminResponse = await fetch(`${API_BASE}/v1/coach/sessions`, {
    headers: { Authorization: `Bearer ${adminToken}` },
  });
  assert(adminResponse.status === 403, `Admin expected 403, got ${adminResponse.status}`);
});

addCheck("Practice question fetch works for authenticated student", async () => {
  const token = makeDevToken("demo", "student", "0001");
  const { response, body } = await getJson(`${API_BASE}/v1/practice/questions?subject=physics&limit=2`, {
    headers: { Authorization: `Bearer ${token}` },
  });

  assert(response.status === 200, `Expected 200, got ${response.status}`);
  assert(Array.isArray(body?.questions), "Expected questions array");
  assert(body.questions.length > 0, "Expected at least one physics question");
});

addCheck("Web redirects guest from protected routes to /login", async () => {
  await expectRedirect("/dashboard", "/login");
  await expectRedirect("/practice", "/login");
  await expectRedirect("/institute/onboarding", "/login");
});

addCheck("Web redirects student away from superadmin login", async () => {
  const studentCookie = makeSessionCookie("student");
  await expectRedirect("/superadmin/login", "/login", studentCookie);
});

addCheck("Web RBAC redirects student away from onboarding", async () => {
  const studentCookie = makeSessionCookie("student");
  await expectRedirect("/institute/onboarding", "/dashboard-entry", studentCookie);
});

addCheck("Web allows admin onboarding page", async () => {
  const adminCookie = makeSessionCookie("admin");
  const response = await fetch(`${WEB_BASE}/institute/onboarding`, {
    method: "GET",
    redirect: "manual",
    headers: { Cookie: adminCookie },
  });

  assert(response.status === 200, `Expected 200, got ${response.status}`);
});

async function run() {
  console.log(`Running W1 verification against API=${API_BASE} WEB=${WEB_BASE}`);

  let passed = 0;
  const failures = [];

  for (const check of checks) {
    try {
      await check.fn();
      passed += 1;
      console.log(`PASS: ${check.name}`);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      failures.push({ name: check.name, message });
      console.error(`FAIL: ${check.name}`);
      console.error(`  ${message}`);
    }
  }

  console.log(`\nResult: ${passed}/${checks.length} checks passed.`);

  if (failures.length > 0) {
    process.exitCode = 1;
  }
}

run().catch((error) => {
  console.error("Unexpected verifier crash:", error);
  process.exit(1);
});
