import test from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  K6_SHA256,
  extractWorkflowCallSecrets,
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

test("verification fails when CD workflows inherit secrets or ci-base over-declares reusable secrets", () => {
  const contents = readPipelineContents(repoRoot);
  assert.deepEqual(extractWorkflowCallSecrets(contents.ciBase), [
    "TURBO_TOKEN",
    "TURBO_TEAM",
  ]);
  contents.cdProd = contents.cdProd.replace(
    /    secrets:\n      TURBO_TOKEN: .*\n      TURBO_TEAM: .*\n/,
    "    secrets: inherit\n"
  );
  contents.cdQa = contents.cdQa.replace(
    /    secrets:\n      TURBO_TOKEN: .*\n      TURBO_TEAM: .*\n/,
    "    secrets: inherit\n"
  );
  contents.ciBase = contents.ciBase.replace(
    "      TURBO_TEAM:\n        required: false\n",
    "      TURBO_TEAM:\n        required: false\n      DOCKERHUB_TOKEN:\n        required: false\n"
  );
  const findings = verifyPipelineContents(contents);
  const failedIds = findings
    .filter((finding) => finding.status === "FAIL")
    .map((finding) => finding.id);
  assert.ok(failedIds.includes("CD-PROD-MINIMAL-CI-SECRETS"));
  assert.ok(failedIds.includes("CD-QA-MINIMAL-CI-SECRETS"));
  assert.ok(failedIds.includes("CI-REUSABLE-MINIMAL-SECRETS"));
});

test("verification fails when k6 checksum verification is removed or altered", () => {
  const contents = readPipelineContents(repoRoot);
  contents.ciBase = contents.ciBase
    .replace(K6_SHA256, "0".repeat(64))
    .replace("sha256sum -c -", "true");
  const findings = verifyPipelineContents(contents);
  const failedIds = findings
    .filter((finding) => finding.status === "FAIL")
    .map((finding) => finding.id);
  assert.ok(failedIds.includes("CI-K6-CHECKSUM"));
});

test("verification fails when QA/PROD image tag verification only checks a single generic match", () => {
  const contents = readPipelineContents(repoRoot);
  const weaken = (text) =>
    text.replace(
      /for service in backend shell public-qr; do[\s\S]*?\n\s*done\n/,
      'if ! printf "%s\\n" "$IMAGES" | grep -q ":$IMAGE_TAG"; then exit 1; fi\n'
    );
  contents.cdProd = weaken(contents.cdProd);
  contents.cdQa = weaken(contents.cdQa);
  const findings = verifyPipelineContents(contents);
  const failedIds = findings
    .filter((finding) => finding.status === "FAIL")
    .map((finding) => finding.id);
  assert.ok(failedIds.includes("CD-PROD-IMAGE-TAG-VERIFY"));
  assert.ok(failedIds.includes("CD-QA-IMAGE-TAG-VERIFY"));
});
