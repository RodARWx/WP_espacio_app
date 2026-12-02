#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";

/**
 * Required HTTP security headers for QA services (A05:2021 Security Misconfiguration).
 */
export const REQUIRED_HEADERS = [
  { id: "OWASP-QA-05-HSTS", header: "strict-transport-security", category: "Security Misconfiguration" },
  { id: "OWASP-QA-05-NOSNIFF", header: "x-content-type-options", expected: "nosniff", category: "Security Misconfiguration" },
  { id: "OWASP-QA-05-FRAME", header: "x-frame-options", category: "Security Misconfiguration" },
  { id: "OWASP-QA-05-CSP", header: "content-security-policy", category: "Security Misconfiguration" },
];

/**
 * Static repository rules covering Injection, Sensitive Data Exposure, SSRF, and Misconfiguration.
 */
export const REPO_RULES = [
  {
    id: "OWASP-QA-03-SECRETS",
    category: "Sensitive Data Exposure",
    description: "No hardcoded private keys, AWS keys, or live Stripe secret keys in tracked files",
    pattern: /(-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----|AKIA[0-9A-Z]{16}|sk_live_[0-9a-zA-Z]{16,})/,
  },
  {
    id: "OWASP-QA-05-CORS",
    category: "Security Misconfiguration",
    description: "No wildcard CORS origin ('*') paired with credentials in service configs",
    pattern: /Access-Control-Allow-Origin["']?\s*[:=]\s*["']\*["']/i,
  },
  {
    id: "OWASP-QA-04-SSRF",
    category: "SSRF",
    description: "No unguarded calls to cloud instance metadata IP 169.254.169.254",
    pattern: /169\.254\.169\.254/,
  },
  {
    id: "OWASP-QA-01-SQLI",
    category: "Injection",
    description: "No raw string-interpolated SQL statements in JS/TS/Java sources",
    pattern: /(?<!\.)\b(?:SELECT\b[^;\n]*\bFROM\b|INSERT\s+INTO\b|UPDATE\s+[A-Za-z_"`\[]+\s+SET\b|DELETE\s+FROM\b)[^;\n]*\$\{[^}]+\}/i,
  },
];

const IGNORED_DIRS = new Set([".git", "node_modules", "dist", "build", "target", ".next"]);
const SELF_FILE = path.normalize("infra/security/owasp-baseline-check.mjs");
const CODE_EXTS = new Set([".js", ".mjs", ".cjs", ".ts", ".tsx", ".jsx", ".java", ".yml", ".yaml", ".json", ".env", ".properties"]);

/**
 * Recursively collects regular files under rootDir, skipping ignored directories.
 */
function collectFiles(rootDir) {
  const results = [];
  for (const entry of fs.readdirSync(rootDir, { withFileTypes: true })) {
    if (IGNORED_DIRS.has(entry.name)) continue;
    const fullPath = path.join(rootDir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectFiles(fullPath));
    } else if (entry.isFile()) {
      results.push(fullPath);
    }
  }
  return results;
}

/**
 * Runs static OWASP baseline checks against a repository directory.
 */
export function runRepoChecks(rootDir) {
  const files = collectFiles(rootDir);
  const findings = [];

  for (const rule of REPO_RULES) {
    const matches = [];
    for (const file of files) {
      const rel = path.relative(rootDir, file);
      if (path.normalize(rel) === SELF_FILE) continue;
      if (rule.id !== "OWASP-QA-03-SECRETS" && !CODE_EXTS.has(path.extname(file).toLowerCase())) continue;
      const content = fs.readFileSync(file, "utf8");
      if (rule.pattern.test(content)) {
        matches.push(rel);
      }
    }
    findings.push({
      id: rule.id,
      category: rule.category,
      status: matches.length === 0 ? "PASS" : "FAIL",
      detail: matches.length === 0 ? `${rule.description} (0 violations across ${files.length} files)` : `Violations in: ${matches.join(", ")}`,
    });
  }
  return findings;
}

/**
 * Probes a live QA HTTP endpoint and validates OWASP security headers.
 */
export async function runHttpChecks(targetUrl, fetchFn = fetch) {
  const res = await fetchFn(targetUrl, { method: "GET" });
  const findings = [];

  for (const rule of REQUIRED_HEADERS) {
    const value = res.headers.get(rule.header);
    const ok = value !== null && (!rule.expected || value.toLowerCase().includes(rule.expected));
    findings.push({
      id: rule.id,
      category: rule.category,
      status: ok ? "PASS" : "FAIL",
      detail: ok ? `${rule.header}: ${value}` : `Missing or invalid header '${rule.header}'`,
    });
  }

  const acao = res.headers.get("access-control-allow-origin");
  findings.push({
    id: "OWASP-QA-05-CORS-LIVE",
    category: "Security Misconfiguration",
    status: acao === "*" ? "FAIL" : "PASS",
    detail: acao === "*" ? "Wildcard Access-Control-Allow-Origin '*' detected" : `CORS origin header: ${acao ?? "not exposed"}`,
  });

  return findings;
}

/**
 * Formats uniform findings into a concise CLI report.
 */
export function formatReport(findings) {
  const lines = findings.map((f) => `[${f.status}] ${f.id} (${f.category}): ${f.detail}`);
  const failed = findings.filter((f) => f.status === "FAIL").length;
  lines.push(`Summary: ${findings.length - failed}/${findings.length} passed, ${failed} failed.`);
  return { text: lines.join("\n"), failed };
}

function parseArgs(argv) {
  const args = { mode: "repo", path: ".", url: "" };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === "--mode" && argv[i + 1]) args.mode = argv[++i];
    else if (argv[i] === "--path" && argv[i + 1]) args.path = argv[++i];
    else if (argv[i] === "--url" && argv[i + 1]) args.url = argv[++i];
  }
  return args;
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1"));
if (isMain) {
  const args = parseArgs(process.argv.slice(2));
  const findings = args.mode === "http" ? await runHttpChecks(args.url) : runRepoChecks(args.path);
  const report = formatReport(findings);
  console.log(report.text);
  process.exitCode = report.failed > 0 ? 1 : 0;
}
