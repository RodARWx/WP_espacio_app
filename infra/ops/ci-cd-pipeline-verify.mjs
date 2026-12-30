#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const PIPELINE_FILES = {
  ciBase: ".github/workflows/ci-base-pipeline.yml",
  cdProd: ".github/workflows/cd-prod-deploy.yml",
  cdQa: ".github/workflows/cd-qa-deploy.yml",
  k6Smoke: "infra/observability/k6/smoke.js",
  k6Load: "infra/observability/k6/load.js",
  k6Shared: "infra/observability/k6/shared.js",
  functionalProfile:
    "apps/backend/infrastructure/src/main/resources/application-functional.yml",
  functionalSmoke: "infra/ops/functional-api-smoke.mjs",
};

function requireTokens(text, tokens) {
  return tokens.filter((token) => !text.includes(token));
}

export const ALLOWED_REUSABLE_CI_SECRETS = ["TURBO_TEAM", "TURBO_TOKEN"];
export const K6_VERSION = "v2.4.0";
export const K6_SHA256 =
  "5a5ecf23529ccf93135bc7e5b0c1cd5126ecf5f2672e22eed1556a0ab74abb87";

export function extractWorkflowCallSecrets(yamlText) {
  const lines = String(yamlText).split(/\r?\n/);
  const secretNames = [];
  let inWorkflowCall = false;
  let inSecrets = false;
  for (const line of lines) {
    if (/^  workflow_call:\s*$/.test(line)) {
      inWorkflowCall = true;
      inSecrets = false;
      continue;
    }
    if (inWorkflowCall && /^  \S/.test(line)) {
      break;
    }
    if (!inWorkflowCall) continue;
    if (/^    secrets:\s*$/.test(line)) {
      inSecrets = true;
      continue;
    }
    if (inSecrets) {
      if (/^    \S/.test(line)) {
        inSecrets = false;
        continue;
      }
      const match = line.match(/^      ([A-Za-z0-9_]+):\s*$/);
      if (match) secretNames.push(match[1]);
    }
  }
  return secretNames;
}

function hasExplicitCiReleaseSecrets(text) {
  return /ci-release-gate:[\s\S]*?uses: \.\/\.github\/workflows\/ci-base-pipeline\.yml\s*\n\s*secrets:\s*\n\s*TURBO_TOKEN: \$\{\{\s*secrets\.TURBO_TOKEN\s*\}\}\s*\n\s*TURBO_TEAM: \$\{\{\s*secrets\.TURBO_TEAM\s*\}\}/.test(
    text
  );
}

function missingImageTagChecks(text, environmentName, imageTagVar) {
  const imageVar = `${environmentName.toUpperCase()}_IMAGES`;
  const normalized = String(text).replace(/\\\$/g, "$");
  const missing = [];
  if (!normalized.includes(`${imageVar}=`)) {
    missing.push(`${imageVar} assignment`);
  }
  if (!normalized.includes("for service in backend shell public-qr; do")) {
    missing.push("loop over backend, shell and public-qr");
  }
  const anchoredPattern = new RegExp(
    `grep -Eq "\\/espacioapp-${environmentName}-\\$\\{service\\}:\\$\\{${imageTagVar}\\}\\$"`
  );
  if (!anchoredPattern.test(normalized)) {
    missing.push(
      `anchored per-service tag check for /espacioapp-${environmentName}-\${service}:\${${imageTagVar}}$`
    );
  }
  return missing;
}

/**
 * Verifies CI/CD contract content for Unit, Functional, E2E, k6, and PROD promotion.
 * @param {Record<string, string>} contents
 */
export function verifyPipelineContents(contents) {
  const findings = [];
  const pushFinding = (id, missing) => {
    findings.push({
      id,
      status: missing.length === 0 ? "PASS" : "FAIL",
      detail:
        missing.length === 0
          ? "Required pipeline contract present."
          : `Missing required token(s): ${missing.join(", ")}`,
    });
  };

  const ciBase = contents.ciBase ?? "";
  pushFinding(
    "CI-TRIGGERS",
    requireTokens(ciBase, [
      "pull_request:",
      "push:",
      "workflow_dispatch:",
      "workflow_call:",
      "develop",
      "qa",
      "main",
    ])
  );
  pushFinding(
    "CI-UNIT-FUNCTIONAL-E2E-K6-JOBS",
    requireTokens(ciBase, [
      "lint-and-build:",
      "unit-tests:",
      "functional-tests:",
      "e2e-playwright:",
      "k6-load-tests:",
      "mvn -B test",
      "infra/ops/functional-api-smoke.mjs",
      "pnpm test:e2e",
      "infra/observability/k6/smoke.js",
      "infra/observability/k6/load.js",
      "K6_PROFILE=ci",
    ])
  );
  pushFinding(
    "CI-JOB-DEPENDENCIES",
    requireTokens(ciBase, [
      "needs: lint-and-build",
      "needs: functional-tests",
    ])
  );

  const declaredSecrets = extractWorkflowCallSecrets(ciBase);
  const usedSecrets = [
    ...new Set(
      [...ciBase.matchAll(/\$\{\{\s*secrets\.([A-Za-z0-9_]+)\s*\}\}/g)].map(
        (match) => match[1]
      )
    ),
  ];
  const secretIssues = [];
  if (
    declaredSecrets.length !== ALLOWED_REUSABLE_CI_SECRETS.length ||
    !ALLOWED_REUSABLE_CI_SECRETS.every((name) => declaredSecrets.includes(name))
  ) {
    secretIssues.push(
      `workflow_call.secrets must declare exactly ${ALLOWED_REUSABLE_CI_SECRETS.join(", ")}; found ${declaredSecrets.join(", ") || "none"}`
    );
  }
  const unexpectedUsedSecrets = usedSecrets.filter(
    (name) => !ALLOWED_REUSABLE_CI_SECRETS.includes(name)
  );
  if (unexpectedUsedSecrets.length > 0) {
    secretIssues.push(`unexpected secrets referenced: ${unexpectedUsedSecrets.join(", ")}`);
  }
  pushFinding("CI-REUSABLE-MINIMAL-SECRETS", secretIssues);

  const k6ChecksumIssues = [];
  if (!ciBase.includes(`K6_VERSION="${K6_VERSION}"`)) {
    k6ChecksumIssues.push("K6_VERSION pin v2.4.0");
  }
  if (!ciBase.includes(`K6_SHA256="${K6_SHA256}"`)) {
    k6ChecksumIssues.push("pinned K6_SHA256 checksum");
  }
  if (
    !ciBase.includes(
      'echo "${K6_SHA256}  /tmp/k6.tar.gz" | sha256sum -c -'
    )
  ) {
    k6ChecksumIssues.push("sha256sum -c verification before extracting k6");
  }
  pushFinding("CI-K6-CHECKSUM", k6ChecksumIssues);

  const k6Smoke = contents.k6Smoke ?? "";
  pushFinding(
    "K6-SMOKE-CONTRACT",
    requireTokens(k6Smoke, [
      "http_req_failed",
      "http_req_duration",
      "/actuator/health",
      "/api/v1/public/properties",
      "expectedStatuses",
    ])
  );
  const k6Load = contents.k6Load ?? "";
  pushFinding(
    "K6-LOAD-CONTRACT",
    requireTokens(k6Load, [
      "ramping-vus",
      "PROFILES",
      "ci:",
      "load:",
      "stress:",
      "thresholds",
      "K6_PROFILE",
    ])
  );
  const k6Shared = contents.k6Shared ?? "";
  pushFinding(
    "K6-SHARED-CONTRACT",
    requireTokens(k6Shared, ["BASE_URL", "PROPERTY_CODE", "http_req_failed"])
  );

  const functionalProfile = contents.functionalProfile ?? "";
  pushFinding(
    "BACKEND-FUNCTIONAL-PROFILE",
    requireTokens(functionalProfile, [
      "autoconfigure:",
      "exclude:",
      "DataSourceAutoConfiguration",
      "MongoAutoConfiguration",
      "redis:",
      "enabled: false",
    ])
  );

  const cdProd = contents.cdProd ?? "";
  pushFinding(
    "CD-PROD-PROMOTION-GATE",
    requireTokens(cdProd, [
      "push:",
      "main",
      "workflow_dispatch:",
      "ci-release-gate:",
      "uses: ./.github/workflows/ci-base-pipeline.yml",
      "needs: ci-release-gate",
      "PROD_IMAGE_TAG",
      "prod-${{ github.sha }}",
    ])
  );
  pushFinding(
    "CD-PROD-HEALTHCHECKS",
    requireTokens(cdProd, [
      "/actuator/health",
      "/healthz",
      "http://127.0.0.1:8080/actuator/health",
      "http://127.0.0.1:80/healthz",
      "http://127.0.0.1:8083/healthz",
      "Verify PROD ALB",
      "PROD_API_GATEWAY_URL",
    ])
  );

  const prodSecretIssues = [];
  if (!hasExplicitCiReleaseSecrets(cdProd)) {
    prodSecretIssues.push(
      "ci-release-gate must explicitly pass only TURBO_TOKEN and TURBO_TEAM"
    );
  }
  if (/secrets:\s*inherit/.test(cdProd)) {
    prodSecretIssues.push("secrets: inherit must not be used");
  }
  pushFinding("CD-PROD-MINIMAL-CI-SECRETS", prodSecretIssues);
  pushFinding(
    "CD-PROD-IMAGE-TAG-VERIFY",
    missingImageTagChecks(cdProd, "prod", "PROD_IMAGE_TAG")
  );

  const cdQa = contents.cdQa ?? "";
  pushFinding(
    "CD-QA-PROMOTION-GATE",
    requireTokens(cdQa, [
      "push:",
      "qa",
      "ci-release-gate:",
      "uses: ./.github/workflows/ci-base-pipeline.yml",
      "needs: ci-release-gate",
      "QA_IMAGE_TAG",
      "qa-${{ github.sha }}",
      "http://127.0.0.1:8080/actuator/health",
      "http://127.0.0.1:80/healthz",
      "http://127.0.0.1:8083/healthz",
    ])
  );
  const qaSecretIssues = [];
  if (!hasExplicitCiReleaseSecrets(cdQa)) {
    qaSecretIssues.push(
      "ci-release-gate must explicitly pass only TURBO_TOKEN and TURBO_TEAM"
    );
  }
  if (/secrets:\s*inherit/.test(cdQa)) {
    qaSecretIssues.push("secrets: inherit must not be used");
  }
  pushFinding("CD-QA-MINIMAL-CI-SECRETS", qaSecretIssues);
  pushFinding(
    "CD-QA-IMAGE-TAG-VERIFY",
    missingImageTagChecks(cdQa, "qa", "QA_IMAGE_TAG")
  );

  const functionalSmoke = contents.functionalSmoke ?? "";
  pushFinding(
    "FUNCTIONAL-SMOKE-SCRIPT",
    requireTokens(functionalSmoke, [
      "/actuator/health",
      "/api/v1/public/properties",
      "/api/v1/properties",
      "OPTIONS",
    ])
  );

  return findings;
}

export function readPipelineContents(rootDir) {
  const contents = {};
  for (const [key, relPath] of Object.entries(PIPELINE_FILES)) {
    const fullPath = path.join(rootDir, relPath);
    contents[key] = fs.existsSync(fullPath) ? fs.readFileSync(fullPath, "utf8") : "";
  }
  return contents;
}

export function runPipelineVerification(rootDir) {
  return verifyPipelineContents(readPipelineContents(rootDir));
}

export function formatPipelineReport(findings) {
  const lines = findings.map(
    (finding) => `[${finding.status}] ${finding.id}: ${finding.detail}`
  );
  const failed = findings.filter((finding) => finding.status === "FAIL").length;
  lines.push(`Summary: ${findings.length - failed}/${findings.length} passed, ${failed} finding(s).`);
  return { text: lines.join("\n"), failed };
}

const isMain =
  process.argv[1] &&
  path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isMain) {
  const targetDir = process.argv[2] || ".";
  const findings = runPipelineVerification(path.resolve(targetDir));
  const report = formatPipelineReport(findings);
  console.log(report.text);
  if (report.failed > 0) {
    process.exit(1);
  }
}
