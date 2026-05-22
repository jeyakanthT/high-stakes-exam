const API_BASE = process.env.W2_API_BASE_URL ?? "http://localhost:8787";

const TOKEN = "Bearer dev:demo:student:0001";
const HEADERS = { Authorization: TOKEN, "Content-Type": "application/json" };

const checks = [];

function addCheck(name, fn) {
  checks.push({ name, fn });
}

function assert(condition, message) {
  if (!condition) {
    throw new Error(message);
  }
}

async function getJson(url, options = {}) {
  const response = await fetch(url, options);
  const body = await response.json();
  return { response, body };
}

addCheck("Question fetch supports difficulty filter", async () => {
  const { response, body } = await getJson(
    `${API_BASE}/v1/practice/questions?subject=physics&difficulty=2&limit=20`,
    { headers: { Authorization: TOKEN } },
  );

  assert(response.status === 200, `Expected 200, got ${response.status}`);
  assert(Array.isArray(body.questions), "Expected questions array");
  assert(body.questions.length > 0, "Expected at least one filtered question");

  const invalid = body.questions.find((q) => q.difficulty !== 2);
  assert(!invalid, "Expected all questions difficulty=2");
});

addCheck("Question fetch supports chapter filter", async () => {
  const chapter = "Laws of Motion";
  const { response, body } = await getJson(
    `${API_BASE}/v1/practice/questions?subject=physics&chapter=${encodeURIComponent(chapter)}&limit=20`,
    { headers: { Authorization: TOKEN } },
  );

  assert(response.status === 200, `Expected 200, got ${response.status}`);
  assert(Array.isArray(body.questions), "Expected questions array");
  assert(body.questions.length > 0, "Expected at least one chapter-filtered question");

  const mismatch = body.questions.find((q) => String(q.chapter).toLowerCase() !== chapter.toLowerCase());
  assert(!mismatch, "Expected all questions from selected chapter");
});

addCheck("Attempt submission persists telemetry", async () => {
  const payload = {
    question_id: "phy-001",
    selected_option: "A",
    time_ms: 1420,
  };

  const postResponse = await fetch(`${API_BASE}/v1/practice/attempts`, {
    method: "POST",
    headers: HEADERS,
    body: JSON.stringify(payload),
  });

  assert(postResponse.status === 200, `Expected 200, got ${postResponse.status}`);

  const { response, body } = await getJson(`${API_BASE}/v1/practice/attempts?limit=5`, {
    headers: { Authorization: TOKEN },
  });

  assert(response.status === 200, `Expected 200, got ${response.status}`);
  assert(Array.isArray(body.attempts), "Expected attempts array");
  assert(body.attempts.length > 0, "Expected persisted attempts");

  const match = body.attempts.find((a) => a.question_id === payload.question_id && a.time_ms === payload.time_ms);
  assert(Boolean(match), "Expected submitted attempt with matching time_ms in query results");
});

async function run() {
  console.log(`Running W2 verification against API=${API_BASE}`);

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
