import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();

const API_BASE = process.env.W6_DASHBOARD_API_BASE_URL ?? "http://localhost:8787";
const DAYS = Math.min(Math.max(Number(process.env.W6_DASHBOARD_DAYS ?? 7), 1), 30);
const AI_ERROR_THRESHOLD_PCT = Math.min(
  Math.max(Number(process.env.W6_DASHBOARD_AI_ERROR_THRESHOLD_PCT ?? 5), 0),
  100,
);

const TOKENS = {
  student: process.env.W6_DASHBOARD_STUDENT_TOKEN ?? "dev:alpha:student:0001",
  coach: process.env.W6_DASHBOARD_COACH_TOKEN ?? "dev:alpha:coach:0001",
  admin: process.env.W6_DASHBOARD_ADMIN_TOKEN ?? "dev:alpha:admin:0001",
  superadmin: process.env.W6_DASHBOARD_SUPERADMIN_TOKEN ?? "dev:root:superadmin:0001",
};

const SUPERADMIN_TARGET_INSTITUTE = process.env.W6_DASHBOARD_TARGET_INSTITUTE ?? "alpha";
const TARGET_FILE = "docs/issue-drafts/role-specific/mvp-w6-dev.md";

function assert(condition, message) {
  if (!condition) {
    throw new Error(message);
  }
}

function updateEvidenceLine(filePath, evidenceLine) {
  const fullPath = path.join(ROOT, filePath);
  const original = fs.readFileSync(fullPath, "utf8");

  const markerRegex = /^- W6 daily ops evidence:.*$/m;
  if (markerRegex.test(original)) {
    const updated = original.replace(markerRegex, evidenceLine);
    fs.writeFileSync(fullPath, updated, "utf8");
    return;
  }

  const header = "### Evidence Log (to fill as work is done)";
  const idx = original.indexOf(header);
  if (idx === -1) {
    fs.writeFileSync(fullPath, `${original}\n\n${evidenceLine}\n`, "utf8");
    return;
  }

  const insertPos = original.indexOf("\n", idx + header.length);
  const updated = `${original.slice(0, insertPos + 1)}\n${evidenceLine}\n${original.slice(insertPos + 1)}`;
  fs.writeFileSync(fullPath, updated, "utf8");
}

async function getJson(url, token) {
  const response = await fetch(url, {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  let body = null;
  try {
    body = await response.json();
  } catch {
    body = null;
  }

  return { response, body };
}

async function runChecks() {
  const checkResults = [];

  const checks = [
    {
      name: "API health endpoint reachable",
      run: async () => {
        const response = await fetch(`${API_BASE}/health`);
        assert(response.status === 200, `Expected 200, got ${response.status}`);
      },
    },
    {
      name: "Admin can read daily dashboard endpoint",
      run: async () => {
        const { response, body } = await getJson(
          `${API_BASE}/v1/dashboard/daily?days=${DAYS}&ai_error_threshold_pct=${AI_ERROR_THRESHOLD_PCT}`,
          TOKENS.admin,
        );

        assert(response.status === 200, `Expected 200, got ${response.status}`);
        assert(body?.days === DAYS, `Expected days=${DAYS}, got ${body?.days}`);
        assert(Array.isArray(body?.rows), "Expected rows array in response");
        assert(body.rows.length === DAYS, `Expected ${DAYS} rows, got ${body.rows.length}`);

        const last = body.rows.at(-1);
        assert(last && typeof last.date === "string", "Expected last row date to be a string");
        assert(typeof last?.attempts_count === "number", "Expected attempts_count number");
        assert(typeof last?.active_students === "number", "Expected active_students number");
        assert(typeof last?.ai_error_rate === "number", "Expected ai_error_rate number");
        assert(typeof last?.payment_success_count === "number", "Expected payment_success_count number");
      },
    },
    {
      name: "Coach can read daily dashboard endpoint",
      run: async () => {
        const { response } = await getJson(
          `${API_BASE}/v1/dashboard/daily?days=${DAYS}&ai_error_threshold_pct=${AI_ERROR_THRESHOLD_PCT}`,
          TOKENS.coach,
        );

        assert(response.status === 200, `Expected 200, got ${response.status}`);
      },
    },
    {
      name: "Student is denied daily dashboard endpoint",
      run: async () => {
        const { response } = await getJson(
          `${API_BASE}/v1/dashboard/daily?days=${DAYS}&ai_error_threshold_pct=${AI_ERROR_THRESHOLD_PCT}`,
          TOKENS.student,
        );

        assert(response.status === 403, `Expected 403, got ${response.status}`);
      },
    },
    {
      name: "Superadmin can target institute override",
      run: async () => {
        const { response, body } = await getJson(
          `${API_BASE}/v1/dashboard/daily?days=${DAYS}&ai_error_threshold_pct=${AI_ERROR_THRESHOLD_PCT}&institute_code=${encodeURIComponent(SUPERADMIN_TARGET_INSTITUTE)}`,
          TOKENS.superadmin,
        );

        assert(response.status === 200, `Expected 200, got ${response.status}`);
        assert(
          body?.institute_code === SUPERADMIN_TARGET_INSTITUTE,
          `Expected institute_code=${SUPERADMIN_TARGET_INSTITUTE}, got ${body?.institute_code}`,
        );
      },
    },
  ];

  for (const check of checks) {
    try {
      await check.run();
      checkResults.push({ name: check.name, ok: true, message: "" });
      console.log(`PASS: ${check.name}`);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      checkResults.push({ name: check.name, ok: false, message });
      console.error(`FAIL: ${check.name}`);
      console.error(`  ${message}`);
    }
  }

  return checkResults;
}

async function run() {
  console.log(
    `Running W6 daily dashboard verification against API=${API_BASE} days=${DAYS} ai_error_threshold_pct=${AI_ERROR_THRESHOLD_PCT}`,
  );

  const checkResults = await runChecks();
  const passed = checkResults.filter((row) => row.ok).length;
  const failed = checkResults.length - passed;
  const overallPass = failed === 0;

  const timestamp = new Date().toISOString();
  const evidenceLine =
    `- W6 daily ops evidence: ${overallPass ? "PASS" : "FAIL"} via npm.cmd run verify:w6-dashboard at ${timestamp} ` +
    `(api=${API_BASE}, days=${DAYS}, ai_error_threshold_pct=${AI_ERROR_THRESHOLD_PCT}, checks_passed=${passed}, checks_failed=${failed}).`;

  updateEvidenceLine(TARGET_FILE, evidenceLine);

  console.log(`Result: ${passed}/${checkResults.length} checks passed.`);
  console.log("W6 daily ops evidence line updated in issue docs.");

  if (!overallPass) {
    const failures = checkResults.filter((row) => !row.ok).map((row) => `${row.name}: ${row.message}`);
    throw new Error(`W6 dashboard verification failed: ${failures.join(" | ")}`);
  }
}

run().catch((error) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
});
