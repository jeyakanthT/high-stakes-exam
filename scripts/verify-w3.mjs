import fs from "node:fs";
import path from "node:path";
import { execSync, spawnSync } from "node:child_process";

const ROOT = process.cwd();

function runScenario(mode) {
  const result = spawnSync(process.execPath, ["scripts/w3-scenario.mjs", mode], {
    cwd: ROOT,
    env: process.env,
    encoding: "utf8",
  });

  if (result.status !== 0) {
    throw new Error(`Scenario ${mode} failed: ${result.stderr || result.stdout}`);
  }

  try {
    return JSON.parse((result.stdout || "").trim());
  } catch {
    throw new Error(`Scenario ${mode} returned invalid JSON: ${result.stdout}`);
  }
}

function assert(condition, message) {
  if (!condition) {
    throw new Error(message);
  }
}

function updateEvidenceLine(filePath, evidenceLine) {
  const fullPath = path.join(ROOT, filePath);
  const original = fs.readFileSync(fullPath, "utf8");

  const markerRegex = /^- W3 automated evidence:.*$/m;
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

function run() {
  console.log("Running W3 verification scenarios...");

  try {
    execSync("npm --prefix apps/api run build", {
      cwd: ROOT,
      stdio: "pipe",
      encoding: "utf8",
    });
  } catch (error) {
    const details =
      error && typeof error === "object" && "stderr" in error
        ? String(error.stderr ?? "")
        : String(error);
    throw new Error(`API build failed before W3 verification: ${details}`);
  }

  const fallback = runScenario("fallback");
  assert(fallback.first.source === "fallback", `Expected fallback source, got ${fallback.first.source}`);

  const success = runScenario("success");
  assert(success.first.source === "gemini", `Expected gemini source, got ${success.first.source}`);
  assert(success.second.source === "cache", `Expected cache source on repeat, got ${success.second.source}`);

  const fail = runScenario("fail");
  assert(fail.first.source === "fallback", `Expected fallback on fail mode, got ${fail.first.source}`);

  const timestamp = new Date().toISOString();
  const evidenceLine = `- W3 automated evidence: PASS via npm.cmd run verify:w3 at ${timestamp} (fallback, gemini, cache assertions).`;

  updateEvidenceLine("docs/issue-drafts/mvp-w3-ai-integration.md", evidenceLine);
  updateEvidenceLine("docs/issue-drafts/role-specific/mvp-w3-dev.md", evidenceLine);

  console.log("PASS: W3 fallback/gemini/cache assertions");
  console.log("PASS: W3 evidence updated in issue docs");
}

try {
  run();
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
}
