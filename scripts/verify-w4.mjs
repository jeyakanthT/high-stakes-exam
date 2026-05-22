import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const API_BASE = process.env.W4_API_BASE_URL ?? "http://localhost:8787";
const TOKEN = process.env.W4_DEV_TOKEN ?? "dev:demo:student:0001";
const SUBJECT = process.env.W4_SUBJECT ?? "physics";
const TOP_LIMIT = Math.max(1, Number(process.env.W4_TOP_LIMIT ?? 3));
const FULL_LIMIT = Math.max(TOP_LIMIT, Number(process.env.W4_FULL_LIMIT ?? 20));

const TARGET_FILES = [
  "docs/issue-drafts/mvp-w4-weak-area-qa.md",
  "docs/issue-drafts/role-specific/mvp-w4-dev.md",
];

function assert(condition, message) {
  if (!condition) {
    throw new Error(message);
  }
}

function authHeaders(extra = {}) {
  return {
    Authorization: `Bearer ${TOKEN}`,
    ...extra,
  };
}

function toWeakAreaMap(items) {
  const map = new Map();
  for (const item of items) {
    map.set(`${item.subject}:${item.chapter}`, Number(item.wrong_count));
  }
  return map;
}

function isSortedByRanking(items) {
  for (let i = 1; i < items.length; i += 1) {
    const prevScore = Number(items[i - 1].weakness_score ?? 0);
    const currScore = Number(items[i].weakness_score ?? 0);

    if (prevScore < currScore) {
      return false;
    }

    if (prevScore === currScore) {
      const prevWrong = Number(items[i - 1].wrong_count ?? 0);
      const currWrong = Number(items[i].wrong_count ?? 0);
      if (prevWrong < currWrong) {
        return false;
      }
    }

    if (
      prevScore === currScore &&
      Number(items[i - 1].wrong_count ?? 0) === Number(items[i].wrong_count ?? 0) &&
      String(items[i - 1].chapter ?? "") > String(items[i].chapter ?? "")
    ) {
      return false;
    }
  }
  return true;
}

function updateEvidenceLine(filePath, evidenceLine) {
  const fullPath = path.join(ROOT, filePath);
  const original = fs.readFileSync(fullPath, "utf8");

  const markerRegex = /^- W4 automated evidence:.*$/m;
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
  assert(response.ok, `API health check failed (${response.status}) at ${API_BASE}/health`);
}

async function getQuestions(subject, limit = 1) {
  const response = await fetch(
    `${API_BASE}/v1/practice/questions?subject=${encodeURIComponent(subject)}&limit=${encodeURIComponent(limit)}`,
    { headers: authHeaders() },
  );

  assert(response.ok, `Questions fetch failed (${response.status})`);
  const data = await response.json();
  const questions = data?.questions ?? [];
  assert(Array.isArray(questions) && questions.length > 0, `No questions available for subject=${subject}`);
  return questions;
}

async function getWeakAreas(limit) {
  const response = await fetch(`${API_BASE}/v1/weak-areas?limit=${encodeURIComponent(limit)}`, {
    headers: authHeaders(),
  });

  assert(response.ok, `Weak-areas fetch failed (${response.status})`);
  const data = await response.json();
  const weakAreas = data?.weak_areas ?? [];

  assert(Array.isArray(weakAreas), "weak_areas must be an array");
  assert(weakAreas.length <= limit, `weak_areas length ${weakAreas.length} exceeds limit=${limit}`);

  for (const item of weakAreas) {
    assert(typeof item.subject === "string" && item.subject.length > 0, "weak_areas.subject missing");
    assert(typeof item.chapter === "string" && item.chapter.length > 0, "weak_areas.chapter missing");
    assert(Number.isFinite(Number(item.wrong_count)), "weak_areas.wrong_count invalid");
    assert(Number.isFinite(Number(item.attempts_count)), "weak_areas.attempts_count invalid");
    assert(Number.isFinite(Number(item.wrong_rate)), "weak_areas.wrong_rate invalid");
    assert(Number.isFinite(Number(item.weakness_score)), "weak_areas.weakness_score invalid");
    assert(typeof item.confidence === "string", "weak_areas.confidence invalid");
    assert(Number.isFinite(Number(item.trend_7d)), "weak_areas.trend_7d invalid");
    assert(typeof item.trend_label === "string", "weak_areas.trend_label invalid");
  }

  assert(isSortedByRanking(weakAreas), "weak_areas not sorted by weakness_score DESC ranking");

  return weakAreas;
}

async function createWrongAttempt(questionId, chapter) {
  const response = await fetch(`${API_BASE}/v1/practice/attempts`, {
    method: "POST",
    headers: authHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify({
      question_id: questionId,
      selected_option: "Z",
      time_ms: 900,
      language_code: "en",
    }),
  });

  assert(response.ok, `Attempt create failed (${response.status}) for ${questionId}`);
  const data = await response.json();
  assert(data?.attempt?.is_correct === false, `Expected wrong attempt for ${questionId}`);

  return chapter;
}

async function run() {
  console.log(`Running W4 verification against API=${API_BASE}`);

  await checkApiHealth();

  const questions = await getQuestions(SUBJECT, 1);
  const targetQuestion = questions[0];
  const targetKey = `${targetQuestion.subject}:${targetQuestion.chapter}`;

  const beforeAll = await getWeakAreas(FULL_LIMIT);
  const beforeMap = toWeakAreaMap(beforeAll);
  const beforeCount = beforeMap.get(targetKey) ?? 0;

  await createWrongAttempt(targetQuestion.id, targetQuestion.chapter);

  const afterAll = await getWeakAreas(FULL_LIMIT);
  const afterMap = toWeakAreaMap(afterAll);
  const afterCount = afterMap.get(targetKey) ?? 0;

  assert(
    afterCount >= beforeCount + 1,
    `Weak-area count did not update for ${targetKey}. before=${beforeCount} after=${afterCount}`,
  );

  const topAreas = await getWeakAreas(TOP_LIMIT);
  assert(topAreas.length <= TOP_LIMIT, `Top weak areas length exceeded limit ${TOP_LIMIT}`);

  const timestamp = new Date().toISOString();
  const evidenceLine = `- W4 automated evidence: PASS via npm.cmd run verify:w4 at ${timestamp} (target=${targetKey}, before=${beforeCount}, after=${afterCount}, top_limit=${TOP_LIMIT}, total_after=${afterAll.length}).`;

  for (const file of TARGET_FILES) {
    updateEvidenceLine(file, evidenceLine);
  }

  console.log(`PASS: weak-area update verified for ${targetKey} (${beforeCount} -> ${afterCount})`);
  console.log(`PASS: top ${TOP_LIMIT} weak-areas endpoint validated`);
  console.log("PASS: W4 evidence updated in issue docs");
}

run().catch((error) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
});
