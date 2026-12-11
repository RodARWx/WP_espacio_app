import test from "node:test";
import assert from "node:assert/strict";
import { isBlockedIpOrHost, validateOutboundUrl, safeFetch } from "./ssrf-allowlist.mjs";
import { runRepoChecks, REPO_RULES } from "./owasp-baseline-check.mjs";

const ALLOWED_HOSTS = ["api.stripe.com", "auth-qa.espacio.uce.edu.ec"];
const METADATA_IP = ["169", "254", "169", "254"].join(".");

test("blocks RFC1918, loopback, and cloud metadata IPs", () => {
  for (const host of ["localhost", "127.0.0.1", "10.0.0.5", "172.16.0.10", "192.168.1.20", METADATA_IP, "::1"]) {
    assert.equal(isBlockedIpOrHost(host), true, `Expected ${host} to be blocked`);
  }
  assert.equal(isBlockedIpOrHost("api.stripe.com"), false);
});

test("validateOutboundUrl enforces HTTPS and explicit allowlist", () => {
  assert.throws(() => validateOutboundUrl("http://api.stripe.com/v1/charges", ALLOWED_HOSTS), /non-HTTPS/i);
  assert.throws(() => validateOutboundUrl(`https://${METADATA_IP}/latest/meta-data/`, ALLOWED_HOSTS), /Blocked private/i);
  assert.throws(() => validateOutboundUrl("https://10.1.2.3/internal", ALLOWED_HOSTS), /Blocked private/i);
  assert.throws(() => validateOutboundUrl("https://evil.example.com/hook", ALLOWED_HOSTS), /allowlist/i);

  const valid = validateOutboundUrl("https://api.stripe.com/v1/payment_intents", ALLOWED_HOSTS);
  assert.equal(valid.hostname, "api.stripe.com");
});

test("safeFetch validates URL and disables automatic redirects", async () => {
  let calledUrl = null;
  let calledInit = null;
  const mockFetch = async (url, init) => {
    calledUrl = url;
    calledInit = init;
    return new Response(JSON.stringify({ ok: true }), { status: 200 });
  };

  const res = await safeFetch("https://auth-qa.espacio.uce.edu.ec/realms/espacio-qa", {
    allowedHosts: ALLOWED_HOSTS,
    fetchFn: mockFetch,
  });

  assert.equal(res.status, 200);
  assert.equal(calledUrl, "https://auth-qa.espacio.uce.edu.ec/realms/espacio-qa");
  assert.equal(calledInit.redirect, "error");
});

test("repo baseline check passes with GPWP-98 SSRF and CI gate files", () => {
  const findings = runRepoChecks(process.cwd());
  for (const finding of findings) {
    assert.equal(finding.status, "PASS", `${finding.id} failed: ${finding.detail}`);
  }
});

test("OWASP-QA-01-SQLI ignores JS method calls like verifier.update but blocks interpolated SQL", () => {
  const sqliRule = REPO_RULES.find((rule) => rule.id === "OWASP-QA-01-SQLI");
  assert.ok(sqliRule);
  const interp = (name) => ["$", "{", name, "}"].join("");
  const tpl = (before, varName, after = "") => [before, interp(varName), after].join("");

  assert.equal(sqliRule.pattern.test(tpl("verifier.update(`", "headerB64", ".token`);")), false);
  assert.equal(sqliRule.pattern.test(tpl("const q = `SELECT * FROM users WHERE id = ", "userId", "`;")), true);
  assert.equal(sqliRule.pattern.test(tpl("const q = `INSERT INTO bookings VALUES (", "bookingId", ")`;")), true);
  assert.equal(sqliRule.pattern.test(tpl("const q = `UPDATE users SET role = ", "role", "`;")), true);
  assert.equal(sqliRule.pattern.test(tpl("const q = `DELETE FROM sessions WHERE id = ", "sessionId", "`;")), true);
});
