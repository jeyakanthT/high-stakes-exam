import fs from "node:fs";
import path from "node:path";
import { performance } from "node:perf_hooks";

const ROOT = process.cwd();

const API_BASE = process.env.W3_API_BASE_URL ?? "http://localhost:8787";
const ATTEMPTS = Math.max(1, Number(process.env.W3_LATENCY_ATTEMPTS ?? 20));
const QUESTION_ID = process.env.W3_LATENCY_QUESTION_ID ?? "phy-001";
const SELECTED_OPTION = process.env.W3_LATENCY_OPTION ?? "A";
const BUDGET_MS = Math.max(1, Number(process.env.W3_LATENCY_BUDGET_MS ?? 6000));
const TOKEN = process.env.W3_DEV_TOKEN ?? "dev:demo:student:0001";

const TARGET_FILES = [
  "docs/issue-drafts/mvp-w3-ai-integration.md",
  "docs/issue-drafts/role-specific/mvp-w3-dev.md",
];

function percentile95(values) {
  const sorted = [...values].sort((a, b) => a - b);
  const idx = Math.max(0, Math.ceil(0.95 * sorted.length) - 1);
  return sorted[idx];
}

function updateEvidenceLine(filePath, evidenceLine) {
  const fullPath = path.join(ROOT, filePath);
  const original = fs.readFileSync(fullPath, "utf8");

  const markerRegex = /^- W3 latency evidence:.*$/m;
  if (markerRegex.test(original)) {
    const updated = original.replace(markerRegex, evidenceLine);
    fs.writeFileSync(fullPath, updated, "utf8");
    return;
  }

  const header = "## Validation Notes";
  const idx = original.indexOf(header);
  if (idx === -1) {
    fs.writeFileSync(fullPath, `${original}\n\n## Validation Notes\n\n${evidenceLine}\n`, "utf8");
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

async function runLatencyPass() {
  const durations = [];
  const sourceCounts = {
    seed: 0,
    gemini: 0,
    cache: 0,
    fallback: 0,
    unknown: 0,
  };

  const headers = {
    Authorization: `Bearer ${TOKEN}`,
    "Content-Type": "application/json",
  };

  for (let i = 0; i < ATTEMPTS; i += 1) {
    const started = performance.now();
    const response = await fetch(`${API_BASE}/v1/practice/attempts`, {
      method: "POST",
      headers,
      body: JSON.stringify({
        question_id: QUESTION_ID,
        selected_option: SELECTED_OPTION,
        time_ms: 1200,
        language_code: "en",
      }),
    });
    const ended = performance.now();

    if (!response.ok) {
      throw new Error(`Attempt request failed on run ${i + 1}/${ATTEMPTS} with status ${response.status}`);
    }

    const json = await response.json();
    const source = json?.attempt?.explanation_source;
    if (source && source in sourceCounts) {
      sourceCounts[source] += 1;
    } else {
      sourceCounts.unknown += 1;
    }

    durations.push(Number((ended - started).toFixed(2)));
  }

  const p95 = Number(percentile95(durations).toFixed(2));
  const avg = Number((durations.reduce((sum, v) => sum + v, 0) / durations.length).toFixed(2));
  const min = Number(Math.min(...durations).toFixed(2));
  const max = Number(Math.max(...durations).toFixed(2));

  return { durations, p95, avg, min, max, sourceCounts };
}

async function run() {
  console.log(`Running W3 latency verification against API=${API_BASE} attempts=${ATTEMPTS}`);

  await checkApiHealth();
  const result = await runLatencyPass();

  const pass = result.p95 <= BUDGET_MS;
  const timestamp = new Date().toISOString();
  const evidenceLine = `- W3 latency evidence: ${pass ? "PASS" : "FAIL"} via npm.cmd run verify:w3-latency at ${timestamp} (attempts=${ATTEMPTS}, p95=${result.p95}ms, avg=${result.avg}ms, min=${result.min}ms, max=${result.max}ms, budget=${BUDGET_MS}ms, sources=${JSON.stringify(result.sourceCounts)}).`;

  for (const file of TARGET_FILES) {
    updateEvidenceLine(file, evidenceLine);
  }

  console.log(`p95=${result.p95}ms avg=${result.avg}ms min=${result.min}ms max=${result.max}ms`);
  console.log(`sources=${JSON.stringify(result.sourceCounts)}`);
  console.log("PASS: W3 latency evidence updated in issue docs");

  if (!pass) {
    throw new Error(`W3 latency budget failed: p95 ${result.p95}ms > budget ${BUDGET_MS}ms`);
  }
}

run().catch((error) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
});
