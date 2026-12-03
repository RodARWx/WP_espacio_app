import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {
  auditGitignore,
  auditDockerfiles,
  auditReadmes,
  runMonorepoAudit,
} from "./monorepo-audit.mjs";

function makeTempDir() {
  return fs.mkdtempSync(path.join(os.tmpdir(), "gpwp-104-audit-"));
}

test("auditGitignore fails when missing or incomplete and passes when complete", () => {
  const dir = makeTempDir();
  assert.equal(auditGitignore(dir).status, "FAIL");

  fs.writeFileSync(dir + "/.gitignore", "node_modules/\n", "utf8");
  assert.equal(auditGitignore(dir).status, "FAIL");

  fs.writeFileSync(
    path.join(dir, ".gitignore"),
    ["node_modules/", "dist/", "target/", ".env", "!.env.example", "*.pem", "*.key"].join("\n"),
    "utf8"
  );
  assert.equal(auditGitignore(dir).status, "PASS");
});

test("auditDockerfiles flags missing Dockerfiles and validates non-root USER + HEALTHCHECK", () => {
  const dir = makeTempDir();
  assert.equal(auditDockerfiles(dir, []).status, "FAIL");

  const df = path.join(dir, "Dockerfile");
  fs.writeFileSync(df, "FROM node:22-alpine\nUSER appuser\nHEALTHCHECK CMD curl -f http://localhost/\n", "utf8");
  assert.equal(auditDockerfiles(dir, [df]).status, "PASS");
});

test("auditReadmes detects minimal root README and passes when documented", () => {
  const dir = makeTempDir();
  const rm = path.join(dir, "README.md");
  fs.writeFileSync(rm, "# App\nShort line\n", "utf8");
  assert.equal(auditReadmes(dir, [rm]).status, "FAIL");

  fs.writeFileSync(rm, "# App\nLine 2\nLine 3\n", "utf8");
  assert.equal(auditReadmes(dir, [rm]).status, "PASS");
});

test("runMonorepoAudit returns 3 structured findings on current repo", () => {
  const findings = runMonorepoAudit(process.cwd());
  assert.equal(findings.length, 3);
  for (const f of findings) {
    assert.ok(["PASS", "FAIL"].includes(f.status));
  }
});
