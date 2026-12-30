import test from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  readPipelineContents,
  runPipelineVerification,
  verifyPipelineContents,
} from "./ci-cd-pipeline-verify.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "..", "..");

test("repository CI/CD pipeline contract passes", () => {
  const findings = runPipelineVerification(repoRoot);
  const failed = findings.filter((finding) => finding.status === "FAIL");
  assert.deepEqual(failed, []);
});

test("verification fails when functional or k6 jobs are missing", () => {
  const contents = readPipelineContents(repoRoot);
  contents.ciBase = contents.ciBase
    .replace("functional-tests:", "removed-functional-job:")
    .replace("k6-load-tests:", "removed-k6-job:");
  const findings = verifyPipelineContents(contents);
  const failedIds = findings
    .filter((finding) => finding.status === "FAIL")
    .map((finding) => finding.id);
  assert.ok(failedIds.includes("CI-UNIT-FUNCTIONAL-E2E-K6-JOBS"));
});

test("verification fails when PROD healthchecks or promotion gate are removed", () => {
  const contents = readPipelineContents(repoRoot);
  contents.cdProd = contents.cdProd
    .replace("uses: ./.github/workflows/ci-base-pipeline.yml", "uses: removed")
    .replaceAll("/actuator/health", "/removed-health");
  const findings = verifyPipelineContents(contents);
  const failedIds = findings
    .filter((finding) => finding.status === "FAIL")
    .map((finding) => finding.id);
  assert.ok(failedIds.includes("CD-PROD-PROMOTION-GATE"));
  assert.ok(failedIds.includes("CD-PROD-HEALTHCHECKS"));
});

test("verification fails when k6 thresholds are removed", () => {
  const contents = readPipelineContents(repoRoot);
  contents.k6Smoke = contents.k6Smoke.replaceAll("http_req_failed", "removed_metric");
  contents.k6Load = contents.k6Load.replace("ramping-vus", "removed-executor");
  const findings = verifyPipelineContents(contents);
  const failedIds = findings
    .filter((finding) => finding.status === "FAIL")
    .map((finding) => finding.id);
  assert.ok(failedIds.includes("K6-SMOKE-CONTRACT"));
  assert.ok(failedIds.includes("K6-LOAD-CONTRACT"));
});
