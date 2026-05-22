import fs from "node:fs";
import path from "node:path";
import { performance } from "node:perf_hooks";

const ROOT = process.cwd();

const API_BASE = process.env.W6_GEMINI_BURST_API_BASE_URL ?? "http://localhost:8787";
const ATTEMPTS = Math.max(10, Number(process.env.W6_GEMINI_BURST_ATTEMPTS ?? 20));
const LATENCY_BUDGET_MS = Math.max(1, Number(process.env.W6_GEMINI_BURST_P95_BUDGET_MS ?? 6000));
const ERROR_BUDGET_PCT = Math.max(0, Number(process.env.W6_GEMINI_BURST_ERROR_BUDGET_PCT ?? 1));
const TOKEN = process.env.W6_GEMINI_BURST_DEV_TOKEN ?? "dev:demo:student:0001";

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
const OPTION_POOL = ["Z", "Y", "X", "W"];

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

function updateEvidenceLine(filePath, evidenceLine) {
  const fullPath = path.join(ROOT, filePath);
  const original = fs.readFileSync(fullPath, "utf8");

  const markerRegex = /^- W6 gemini burst evidence:.*$/m;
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

async function runBurstPass() {
  const headers = {
    Authorization: `Bearer ${TOKEN}`,
    "Content-Type": "application/json",
  };

  const durations = [];
  const sourceCounts = { seed: 0, gemini: 0, cache: 0, fallback: 0, unknown: 0 };
  let failedResponses = 0;

  for (let i = 0; i < ATTEMPTS; i += 1) {
    const questionId = QUESTION_POOL[i % QUESTION_POOL.length];
    const selectedOption = OPTION_POOL[Math.floor(i / QUESTION_POOL.length) % OPTION_POOL.length];

    const started = performance.now();
    const response = await fetch(`${API_BASE}/v1/practice/attempts`, {
      method: "POST",
      headers,
      body: JSON.stringify({
        question_id: questionId,
        selected_option: selectedOption,
        time_ms: 1400,
        language_code: "en",
      }),
    });
    const ended = performance.now();

    durations.push(Number((ended - started).toFixed(2)));

    if (!response.ok) {
      failedResponses += 1;
      continue;
    }

    const json = await response.json();
    const source = json?.attempt?.explanation_source;
    if (source && source in sourceCounts) {
      sourceCounts[source] += 1;
    } else {
      sourceCounts.unknown += 1;
    }
  }

  const stats = summarize(durations);
  const errorRatePct = Number(((failedResponses / ATTEMPTS) * 100).toFixed(2));
  const fallbackRatePct = Number((((sourceCounts.fallback || 0) / ATTEMPTS) * 100).toFixed(2));

  return {
    ...stats,
    sourceCounts,
    failedResponses,
    errorRatePct,
    fallbackRatePct,
  };
}

async function run() {
  console.log(`Running W6 Gemini transient-burst verification against API=${API_BASE} attempts=${ATTEMPTS}`);

  await checkApiHealth();
  const result = await runBurstPass();

  const latencyPass = result.p95 <= LATENCY_BUDGET_MS;
  const errorBudgetPass = result.errorRatePct <= ERROR_BUDGET_PCT;
  const retryPathExercised = result.fallbackRatePct > 0;
  const pass = latencyPass && errorBudgetPass && retryPathExercised;

  const timestamp = new Date().toISOString();
  const evidenceLine =
    `- W6 gemini burst evidence: ${pass ? "PASS" : "FAIL"} via npm.cmd run verify:w6-gemini-burst at ${timestamp} ` +
    `(attempts=${ATTEMPTS}, p95=${result.p95}ms, avg=${result.avg}ms, min=${result.min}ms, max=${result.max}ms, ` +
    `latency_budget=${LATENCY_BUDGET_MS}ms, api_error_rate_pct=${result.errorRatePct}, error_budget_pct=${ERROR_BUDGET_PCT}, ` +
    `fallback_rate_pct=${result.fallbackRatePct}, sources=${JSON.stringify(result.sourceCounts)}).`;

  updateEvidenceLine(TARGET_FILE, evidenceLine);

  console.log(`p95=${result.p95}ms avg=${result.avg}ms min=${result.min}ms max=${result.max}ms`);
  console.log(`api_error_rate_pct=${result.errorRatePct} fallback_rate_pct=${result.fallbackRatePct}`);
  console.log(`sources=${JSON.stringify(result.sourceCounts)}`);
  console.log("PASS: W6 Gemini burst evidence updated in issue docs");

  if (!pass) {
    throw new Error(
      `W6 Gemini burst budget failed: p95=${result.p95}ms (budget ${LATENCY_BUDGET_MS}ms), error_rate=${result.errorRatePct}% (budget ${ERROR_BUDGET_PCT}%), fallback_rate=${result.fallbackRatePct}%`,
    );
  }
}

run().catch((error) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
});
