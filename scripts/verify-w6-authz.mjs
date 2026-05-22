const API_BASE = process.env.W6_AUTH_API_BASE_URL ?? "http://localhost:8787";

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

function authHeaders(token, extra = {}) {
  return {
    Authorization: `Bearer ${token}`,
    ...extra,
  };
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

async function postJson(url, token, payload) {
  return getJson(url, {
    method: "POST",
    headers: authHeaders(token, { "Content-Type": "application/json" }),
    body: JSON.stringify(payload),
  });
}

const TOKENS = {
  student1: makeDevToken("alpha", "student", "0001"),
  student2: makeDevToken("alpha", "student", "0002"),
  coach1: makeDevToken("alpha", "coach", "0001"),
  adminAlpha: makeDevToken("alpha", "admin", "0001"),
  superadminRoot: makeDevToken("root", "superadmin", "0001"),
};

addCheck("API health endpoint is reachable", async () => {
  const { response, body } = await getJson(`${API_BASE}/health`);
  assert(response.status === 200, `Expected 200, got ${response.status}`);
  assert(body?.status === "ok", "Expected health status=ok");
});

addCheck("Student role matrix: allowed student routes, denied admin/coach routes", async () => {
  const me = await getJson(`${API_BASE}/v1/me`, {
    headers: authHeaders(TOKENS.student1),
  });
  assert(me.response.status === 200, `Student /v1/me expected 200, got ${me.response.status}`);
  assert(me.body?.user?.role === "student", "Student /v1/me role mismatch");

  const questions = await getJson(`${API_BASE}/v1/practice/questions?subject=physics&limit=1`, {
    headers: authHeaders(TOKENS.student1),
  });
  assert(questions.response.status === 200, `Student questions expected 200, got ${questions.response.status}`);

  const partnerDenied = await getJson(`${API_BASE}/v1/partner/students`, {
    headers: authHeaders(TOKENS.student1),
  });
  assert(partnerDenied.response.status === 403, `Student partner route expected 403, got ${partnerDenied.response.status}`);

  const coachDenied = await getJson(`${API_BASE}/v1/coach/sessions`, {
    headers: authHeaders(TOKENS.student1),
  });
  assert(coachDenied.response.status === 403, `Student coach route expected 403, got ${coachDenied.response.status}`);
});

addCheck("Coach role matrix: allowed coach routes, denied partner-admin routes", async () => {
  const coachSessions = await getJson(`${API_BASE}/v1/coach/sessions`, {
    headers: authHeaders(TOKENS.coach1),
  });
  assert(coachSessions.response.status === 200, `Coach sessions expected 200, got ${coachSessions.response.status}`);

  const attempts = await getJson(`${API_BASE}/v1/practice/attempts?limit=5`, {
    headers: authHeaders(TOKENS.coach1),
  });
  assert(attempts.response.status === 200, `Coach attempts expected 200, got ${attempts.response.status}`);

  const partnerDenied = await getJson(`${API_BASE}/v1/partner/students`, {
    headers: authHeaders(TOKENS.coach1),
  });
  assert(partnerDenied.response.status === 403, `Coach partner route expected 403, got ${partnerDenied.response.status}`);
});

addCheck("Admin and superadmin matrix: expected access and denial behavior", async () => {
  const adminPartner = await getJson(`${API_BASE}/v1/partner/students?limit=5`, {
    headers: authHeaders(TOKENS.adminAlpha),
  });
  assert(adminPartner.response.status === 200, `Admin partner route expected 200, got ${adminPartner.response.status}`);

  const adminAttemptsDenied = await getJson(`${API_BASE}/v1/practice/attempts?limit=5`, {
    headers: authHeaders(TOKENS.adminAlpha),
  });
  assert(adminAttemptsDenied.response.status === 403, `Admin attempts route expected 403, got ${adminAttemptsDenied.response.status}`);

  const superadminPartner = await getJson(`${API_BASE}/v1/partner/students?limit=5`, {
    headers: authHeaders(TOKENS.superadminRoot),
  });
  assert(superadminPartner.response.status === 200, `Superadmin partner route expected 200, got ${superadminPartner.response.status}`);

  const superadminCoach = await getJson(`${API_BASE}/v1/coach/sessions?limit=5`, {
    headers: authHeaders(TOKENS.superadminRoot),
  });
  assert(superadminCoach.response.status === 200, `Superadmin coach route expected 200, got ${superadminCoach.response.status}`);
});

addCheck("Student-scope boundaries: writes and reads are token-scoped", async () => {
  const attempt1 = await postJson(`${API_BASE}/v1/practice/attempts`, TOKENS.student1, {
    question_id: "phy-001",
    selected_option: "B",
    time_ms: 1101,
    student_id: "student0002",
  });
  assert(attempt1.response.status === 200, `Student1 submit expected 200, got ${attempt1.response.status}`);

  const attempt2 = await postJson(`${API_BASE}/v1/practice/attempts`, TOKENS.student2, {
    question_id: "phy-002",
    selected_option: "A",
    time_ms: 1102,
    student_id: "student0001",
  });
  assert(attempt2.response.status === 200, `Student2 submit expected 200, got ${attempt2.response.status}`);

  const s1Attempts = await getJson(`${API_BASE}/v1/practice/attempts?limit=20`, {
    headers: authHeaders(TOKENS.student1),
  });
  assert(s1Attempts.response.status === 200, `Student1 attempts expected 200, got ${s1Attempts.response.status}`);
  assert(
    Array.isArray(s1Attempts.body?.attempts) && s1Attempts.body.attempts.every((row) => row.student_id === "student0001"),
    "Student1 attempts contained cross-student rows",
  );

  const s2Attempts = await getJson(`${API_BASE}/v1/practice/attempts?limit=20`, {
    headers: authHeaders(TOKENS.student2),
  });
  assert(s2Attempts.response.status === 200, `Student2 attempts expected 200, got ${s2Attempts.response.status}`);
  assert(
    Array.isArray(s2Attempts.body?.attempts) && s2Attempts.body.attempts.every((row) => row.student_id === "student0002"),
    "Student2 attempts contained cross-student rows",
  );
});

addCheck("Partner-scope boundaries: admin is institute-locked and superadmin can target institute", async () => {
  const unique = Date.now();
  const alphaMember = String(unique % 10000).padStart(4, "0");
  const betaMember = String((unique + 1) % 10000).padStart(4, "0");

  const adminCreate = await postJson(`${API_BASE}/v1/partner/students`, TOKENS.adminAlpha, {
    institute_code: "beta",
    member_sequence: alphaMember,
    display_name: "alpha-admin-created",
  });
  assert(adminCreate.response.status === 201, `Admin create expected 201, got ${adminCreate.response.status}`);
  assert(
    adminCreate.body?.student?.institute_code === "alpha",
    `Admin create should remain in alpha, got ${adminCreate.body?.student?.institute_code}`,
  );

  const superCreate = await postJson(`${API_BASE}/v1/partner/students`, TOKENS.superadminRoot, {
    institute_code: "beta",
    member_sequence: betaMember,
    display_name: "beta-superadmin-created",
  });
  assert(superCreate.response.status === 201, `Superadmin create expected 201, got ${superCreate.response.status}`);
  assert(
    superCreate.body?.student?.institute_code === "beta",
    `Superadmin create should target beta, got ${superCreate.body?.student?.institute_code}`,
  );

  const adminListForcedAlpha = await getJson(
    `${API_BASE}/v1/partner/students?institute_code=beta&q=${encodeURIComponent(betaMember)}&limit=50`,
    {
      headers: authHeaders(TOKENS.adminAlpha),
    },
  );
  assert(adminListForcedAlpha.response.status === 200, `Admin list expected 200, got ${adminListForcedAlpha.response.status}`);
  const adminRows = adminListForcedAlpha.body?.students ?? [];
  assert(
    Array.isArray(adminRows) && adminRows.every((row) => row.institute_code === "alpha"),
    "Admin list leaked non-alpha institute rows",
  );
  assert(
    adminRows.every((row) => row.member_sequence !== betaMember),
    "Admin list unexpectedly returned beta institute student",
  );

  const superListBeta = await getJson(
    `${API_BASE}/v1/partner/students?institute_code=beta&q=${encodeURIComponent(betaMember)}&limit=50`,
    {
      headers: authHeaders(TOKENS.superadminRoot),
    },
  );
  assert(superListBeta.response.status === 200, `Superadmin beta list expected 200, got ${superListBeta.response.status}`);
  const superRows = superListBeta.body?.students ?? [];
  assert(
    Array.isArray(superRows) && superRows.some((row) => row.institute_code === "beta" && row.member_sequence === betaMember),
    "Superadmin beta-scoped listing did not return expected beta student",
  );
});

async function run() {
  console.log(`Running W6 auth matrix verification against API=${API_BASE}`);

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
