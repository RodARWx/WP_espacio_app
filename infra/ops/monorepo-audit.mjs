#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const IGNORED_DIRS = new Set([".git", "node_modules", "dist", "build", "target", ".next", ".turbo"]);

export const REQUIRED_GITIGNORE_PATTERNS = [
  "node_modules/",
  "dist/",
  "target/",
  ".env",
  "!.env.example",
  "*.pem",
  "*.key",
];

/**
 * Recursively collects tracked-candidate files under rootDir.
 * @param {string} rootDir
 * @returns {string[]}
 */
export function collectRepoFiles(rootDir) {
  const results = [];
  for (const entry of fs.readdirSync(rootDir, { withFileTypes: true })) {
    if (IGNORED_DIRS.has(entry.name)) continue;
    const fullPath = path.join(rootDir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectRepoFiles(fullPath));
    } else if (entry.isFile()) {
      results.push(fullPath);
    }
  }
  return results;
}

/**
 * Audits root .gitignore presence and mandatory secret/artifact ignore rules.
 * @param {string} rootDir
 */
export function auditGitignore(rootDir) {
  const gitignorePath = path.join(rootDir, ".gitignore");
  if (!fs.existsSync(gitignorePath)) {
    return {
      id: "AUDIT-GITIGNORE",
      status: "FAIL",
      detail: "Root .gitignore is missing on this branch (exists on GPWP-36 / GPWP-100, pending merge to develop).",
    };
  }
  const lines = fs
    .readFileSync(gitignorePath, "utf8")
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith("#"));

  const missing = REQUIRED_GITIGNORE_PATTERNS.filter((p) => !lines.includes(p));
  return {
    id: "AUDIT-GITIGNORE",
    status: missing.length === 0 ? "PASS" : "FAIL",
    detail:
      missing.length === 0
        ? `Root .gitignore covers all ${REQUIRED_GITIGNORE_PATTERNS.length} required patterns.`
        : `Root .gitignore is missing patterns: ${missing.join(", ")}`,
  };
}

/**
 * Audits Dockerfiles and docker-compose manifests across the repository.
 * @param {string} rootDir
 * @param {string[]} files
 */
export function auditDockerfiles(rootDir, files) {
  const relFiles = files.map((f) => path.relative(rootDir, f).replace(/\\/g, "/"));
  const dockerfiles = relFiles.filter((f) => path.basename(f).startsWith("Dockerfile"));
  const composeFiles = relFiles.filter((f) => /docker-compose.*\.ya?ml$/i.test(path.basename(f)));

  if (dockerfiles.length === 0) {
    return {
      id: "AUDIT-DOCKER",
      status: "FAIL",
      detail: `0 Dockerfiles found in branch (blocked on GPWP-85, GPWP-87, GPWP-103); compose files found: ${composeFiles.length}.`,
    };
  }

  const issues = [];
  for (const df of dockerfiles) {
    const content = fs.readFileSync(path.join(rootDir, df), "utf8");
    if (!/\bUSER\s+(?!root\b)\S+/i.test(content)) {
      issues.push(`${df} missing non-root USER`);
    }
    if (!/\bHEALTHCHECK\b/i.test(content)) {
      issues.push(`${df} missing HEALTHCHECK`);
    }
  }

  return {
    id: "AUDIT-DOCKER",
    status: issues.length === 0 ? "PASS" : "FAIL",
    detail:
      issues.length === 0
        ? `Audited ${dockerfiles.length} Dockerfile(s) and ${composeFiles.length} compose file(s) with 0 issues.`
        : `Dockerfile findings: ${issues.join("; ")}`,
  };
}

/**
 * Audits root and monorepo README.md documentation coverage.
 * @param {string} rootDir
 * @param {string[]} files
 */
export function auditReadmes(rootDir, files) {
  const relFiles = files.map((f) => path.relative(rootDir, f).replace(/\\/g, "/"));
  const readmes = relFiles.filter((f) => path.basename(f).toLowerCase() === "readme.md");
  const rootReadme = path.join(rootDir, "README.md");

  if (!fs.existsSync(rootReadme)) {
    return { id: "AUDIT-README", status: "FAIL", detail: "Root README.md is missing." };
  }
  const lineCount = fs.readFileSync(rootReadme, "utf8").split(/\r?\n/).filter((l) => l.trim()).length;
  const ok = lineCount >= 3 && readmes.length >= 1;
  return {
    id: "AUDIT-README",
    status: ok ? "PASS" : "FAIL",
    detail: ok
      ? `Found ${readmes.length} README.md file(s); root README.md has ${lineCount} non-empty lines.`
      : `Root README.md has only ${lineCount} non-empty line(s); monorepo READMEs from GPWP-36 are pending merge to develop.`,
  };
}

const SECRET_PATTERNS = [
  { name: "AWS Access Key", regex: /\bAKIA[0-9A-Z]{16}\b/ },
  { name: "GitHub Token", regex: /\bghp_[A-Za-z0-9]{36}\b/ },
  { name: "DockerHub PAT", regex: /\bdckr_pat_[A-Za-z0-9_-]+\b/ },
  { name: "PEM Private Key", regex: /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/ },
];

const BINARY_EXTENSIONS = new Set([
  ".png", ".svg", ".jpg", ".jpeg", ".gif", ".ico", ".webp",
  ".woff", ".woff2", ".ttf", ".eot", ".wasm", ".pdf", ".zip", ".jar", ".class",
]);

/**
 * Audits repository files for hardcoded secrets, tokens, or private keys.
 * @param {string} rootDir
 * @param {string[]} files
 */
export function auditSecrets(rootDir, files) {
  const findings = [];
  for (const filePath of files) {
    const base = path.basename(filePath);
    const ext = path.extname(filePath).toLowerCase();
    if (
      base === "pnpm-lock.yaml" ||
      base.endsWith(".example") ||
      base.endsWith(".test.mjs") ||
      BINARY_EXTENSIONS.has(ext)
    ) {
      continue;
    }
    const content = fs.readFileSync(filePath, "utf8");
    const rel = path.relative(rootDir, filePath).replace(/\\/g, "/");
    for (const { name, regex } of SECRET_PATTERNS) {
      if (regex.test(content)) {
        findings.push(`${rel} (${name})`);
      }
    }
  }
  return {
    id: "AUDIT-SECRETS",
    status: findings.length === 0 ? "PASS" : "FAIL",
    detail:
      findings.length === 0
        ? "No hardcoded secrets, tokens, or private keys detected."
        : `Hardcoded secret pattern(s) found: ${findings.join("; ")}`,
  };
}

/**
 * Runs the full monorepo audit for .gitignore, Dockerfiles, README.md, and secrets.
 * @param {string} rootDir
 */
export function runMonorepoAudit(rootDir) {
  const files = collectRepoFiles(rootDir);
  return [
    auditGitignore(rootDir),
    auditDockerfiles(rootDir, files),
    auditReadmes(rootDir, files),
    auditSecrets(rootDir, files),
  ];
}

export function formatAuditReport(findings) {
  const lines = findings.map((f) => `[${f.status}] ${f.id}: ${f.detail}`);
  const failed = findings.filter((f) => f.status === "FAIL").length;
  lines.push(`Summary: ${findings.length - failed}/${findings.length} passed, ${failed} finding(s).`);
  return { text: lines.join("\n"), failed };
}

const isMain =
  process.argv[1] &&
  path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isMain) {
  const targetDir = process.argv[2] || ".";
  const findings = runMonorepoAudit(path.resolve(targetDir));
  const report = formatAuditReport(findings);
  console.log(report.text);
  if (report.failed > 0) {
    process.exit(1);
  }
}
