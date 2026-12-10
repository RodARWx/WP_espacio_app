import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import {
  QA_SECURITY_HEADERS,
  buildStrictCorsHeaders,
  applyQaSecurityHeaders,
} from "./qa-security-headers.mjs";
import { runHttpChecks, runRepoChecks } from "./owasp-baseline-check.mjs";

const QA_ORIGINS = ["https://qa.espacio.uce.edu.ec", "https://admin-qa.espacio.uce.edu.ec"];

test("rejects wildcard origin in allowedOrigins", () => {
  assert.throws(() => buildStrictCorsHeaders("https://qa.espacio.uce.edu.ec", ["*"]), /wildcard/i);
  assert.throws(
    () => buildStrictCorsHeaders("https://qa.espacio.uce.edu.ec", ["https://*.espacio.uce.edu.ec"]),
    /wildcard/i
  );
});

test("sets exact Access-Control-Allow-Origin only for allowlisted origins", () => {
  const allowed = buildStrictCorsHeaders("https://qa.espacio.uce.edu.ec", QA_ORIGINS);
  assert.equal(allowed["Access-Control-Allow-Origin"], "https://qa.espacio.uce.edu.ec");
  assert.equal(allowed["Vary"], "Origin");

  const denied = buildStrictCorsHeaders("https://evil.example.com", QA_ORIGINS);
  assert.equal(denied["Access-Control-Allow-Origin"], undefined);
  assert.equal(denied["Vary"], "Origin");
});

test("QA HTTP server with applyQaSecurityHeaders passes owasp-baseline-check --mode http", async () => {
  const server = http.createServer((req, res) => {
    applyQaSecurityHeaders(res, {
      requestOrigin: req.headers.origin,
      allowedOrigins: QA_ORIGINS,
    });
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ status: "ok" }));
  });

  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address();
  try {
    const findings = await runHttpChecks(`http://127.0.0.1:${port}/health`, (url, opts) =>
      fetch(url, { ...opts, headers: { Origin: QA_ORIGINS[0] } })
    );
    for (const finding of findings) {
      assert.equal(finding.status, "PASS", `${finding.id} failed: ${finding.detail}`);
    }
    assert.equal(QA_SECURITY_HEADERS["X-Frame-Options"], "DENY");
    assert.equal(QA_SECURITY_HEADERS["X-Content-Type-Options"], "nosniff");
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test("repo baseline check passes with GPWP-97 security files", () => {
  const findings = runRepoChecks(process.cwd());
  for (const finding of findings) {
    assert.equal(finding.status, "PASS", `${finding.id} failed: ${finding.detail}`);
  }
});
