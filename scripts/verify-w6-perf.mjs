import fs from "node:fs";
import path from "node:path";
import { performance } from "node:perf_hooks";

const ROOT = process.cwd();

const API_BASE = process.env.W6_PERF_API_BASE_URL ?? "http://localhost:8787";
const ATTEMPTS = Math.max(5, Number(process.env.W6_PERF_ATTEMPTS ?? 40));
const BUDGET_MS = Math.max(1, Number(process.env.W6_PERF_P95_BUDGET_MS ?? 400));
const TOKEN = process.env.W6_PERF_DEV_TOKEN ?? "dev:demo:student:0001";
const SUBJECT = process.env.W6_PERF_SUBJECT ?? "physics";
const QUESTION_LIMIT = Math.max(1, Number(process.env.W6_PERF_QUESTION_LIMIT ?? 20));
const WEAK_AREAS_LIMIT = Math.max(1, Number(process.env.W6_PERF_WEAK_AREAS_LIMIT ?? 3));

const TARGET_FILE = "docs/issue-drafts/role-specific/mvp-w6-dev.md";

const QUESTION_POOL = [
  "phy-001",
  "phy-002",
  "phy-003",
  "phy-004",
  "phy-005",
  "che-001",
  "che-002",
  "che-003",
  "che-004",
  "che-005",
  "bio-001",
  "bio-002",
  "bio-003",
  "bio-004",
  "bio-005",
];

function percentile95(values) {
  const sorted = [...values].sort((a, b) => a - b);
  const idx = Math.max(0, Math.ceil(0.95 * sorted.length) - 1);
  return sorted[idx];
}

function summarize(values) {
  const p95 = Number(percentile95(values).toFixed(2));
  const avg = Number((values.reduce((sum, v) => sum + v, 0) / values.length).toFixed(2));
  const min = Number(Math.min(...values).toFixed(2));
  const max = Number(Math.max(...values).toFixed(2));
  return { p95, avg, min, max };
}

function nextOption(option) {
  if (option === "A") return "B";
  if (option === "B") return "C";
  if (option === "C") return "D";
  return "A";
}

function updateEvidenceLine(filePath, evidenceLine) {
  const fullPath = path.join(ROOT, filePath);
  const original = fs.readFileSync(fullPath, "utf8");

  const markerRegex = /^- W6 p95 evidence:.*$/m;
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

async function checkApiHealth() {
  const response = await fetch(`${API_BASE}/health`);
  if (!response.ok) {
    throw new Error(`API health check failed (${response.status}) at ${API_BASE}/health`);
  }
}

async function runQuestionFetchPass() {
  const durations = [];
  const headers = { Authorization: `Bearer ${TOKEN}` };

  for (let i = 0; i < ATTEMPTS; i += 1) {
    const started = performance.now();
    const response = await fetch(
      `${API_BASE}/v1/practice/questions?subject=${encodeURIComponent(SUBJECT)}&limit=${encodeURIComponent(QUESTION_LIMIT)}`,
      { headers },
    );
    const ended = performance.now();

    if (!response.ok) {
      throw new Error(`Question fetch failed on run ${i + 1}/${ATTEMPTS} with status ${response.status}`);
    }

    const body = await response.json();
    if (!Array.isArray(body?.questions)) {
      throw new Error(`Question fetch returned invalid payload on run ${i + 1}/${ATTEMPTS}`);
    }

    durations.push(Number((ended - started).toFixed(2)));
  }

  return summarize(durations);
}

async function runAttemptSubmitPass() {
  const durations = [];
  const sourceCounts = { seed: 0, gemini: 0, cache: 0, fallback: 0, unknown: 0 };
  const optionByQuestion = new Map();
  const headers = {
    Authorization: `Bearer ${TOKEN}`,
    "Content-Type": "application/json",
  };

  for (let i = 0; i < ATTEMPTS; i += 1) {
    const questionId = QUESTION_POOL[i % QUESTION_POOL.length];
    const current = optionByQuestion.get(questionId) ?? "A";

    const started = performance.now();
    let response = await fetch(`${API_BASE}/v1/practice/attempts`, {
      method: "POST",
      headers,
      body: JSON.stringify({
        question_id: questionId,
        selected_option: current,
        time_ms: 1000 + (i % 200),
        language_code: "en",
      }),
    });

    let selected = current;
    if (response.status === 409) {
      selected = nextOption(current);
      response = await fetch(`${API_BASE}/v1/practice/attempts`, {
        method: "POST",
        headers,
        body: JSON.stringify({
          question_id: questionId,
          selected_option: selected,
          time_ms: 1000 + (i % 200),
          language_code: "en",
        }),
      });
    }
    const ended = performance.now();

    if (!response.ok) {
      throw new Error(`Attempt submit failed on run ${i + 1}/${ATTEMPTS} with status ${response.status}`);
    }

    optionByQuestion.set(questionId, nextOption(selected));

    const body = await response.json();
    const source = body?.attempt?.explanation_source;
    if (source && source in sourceCounts) {
      sourceCounts[source] += 1;
    } else {
      sourceCounts.unknown += 1;
    }

    durations.push(Number((ended - started).toFixed(2)));
  }

  return { ...summarize(durations), sourceCounts };
}

async function runWeakAreasFetchPass() {
  const durations = [];
  const headers = { Authorization: `Bearer ${TOKEN}` };

  for (let i = 0; i < ATTEMPTS; i += 1) {
    const started = performance.now();
    const response = await fetch(`${API_BASE}/v1/weak-areas?limit=${encodeURIComponent(WEAK_AREAS_LIMIT)}`, {
      headers,
    });
    const ended = performance.now();

    if (!response.ok) {
      throw new Error(`Weak-areas fetch failed on run ${i + 1}/${ATTEMPTS} with status ${response.status}`);
    }

    const body = await response.json();
    if (!Array.isArray(body?.weak_areas)) {
      throw new Error(`Weak-areas fetch returned invalid payload on run ${i + 1}/${ATTEMPTS}`);
    }

    durations.push(Number((ended - started).toFixed(2)));
  }

  return summarize(durations);
}

async function run() {
  console.log(`Running W6 performance verification against API=${API_BASE} attempts=${ATTEMPTS}`);

  await checkApiHealth();

  const questions = await runQuestionFetchPass();
  const attempts = await runAttemptSubmitPass();
  const weakAreas = await runWeakAreasFetchPass();

  const pass = questions.p95 <= BUDGET_MS && attempts.p95 <= BUDGET_MS && weakAreas.p95 <= BUDGET_MS;
  const timestamp = new Date().toISOString();

  const evidenceLine =
    `- W6 p95 evidence: ${pass ? "PASS" : "FAIL"} via npm.cmd run verify:w6-perf at ${timestamp} ` +
    `(budget=${BUDGET_MS}ms, attempts=${ATTEMPTS}, ` +
    `question_fetch={p95:${questions.p95},avg:${questions.avg},min:${questions.min},max:${questions.max}}, ` +
    `attempt_submit={p95:${attempts.p95},avg:${attempts.avg},min:${attempts.min},max:${attempts.max},sources:${JSON.stringify(attempts.sourceCounts)}}, ` +
    `weak_areas_fetch={p95:${weakAreas.p95},avg:${weakAreas.avg},min:${weakAreas.min},max:${weakAreas.max}}).`;

  updateEvidenceLine(TARGET_FILE, evidenceLine);

  console.log(`question_fetch p95=${questions.p95}ms avg=${questions.avg}ms min=${questions.min}ms max=${questions.max}ms`);
  console.log(`attempt_submit p95=${attempts.p95}ms avg=${attempts.avg}ms min=${attempts.min}ms max=${attempts.max}ms`);
  console.log(`attempt_submit sources=${JSON.stringify(attempts.sourceCounts)}`);
  console.log(`weak_areas_fetch p95=${weakAreas.p95}ms avg=${weakAreas.avg}ms min=${weakAreas.min}ms max=${weakAreas.max}ms`);
  console.log("PASS: W6 p95 evidence updated in issue docs");

  if (!pass) {
    throw new Error(
      `W6 p95 budget failed: question_fetch=${questions.p95}ms attempt_submit=${attempts.p95}ms weak_areas_fetch=${weakAreas.p95}ms budget=${BUDGET_MS}ms`,
    );
  }
}

run().catch((error) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
});
