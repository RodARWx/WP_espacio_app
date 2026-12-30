import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const repoRoot = process.cwd();

function read(relPath) {
  return fs.readFileSync(path.join(repoRoot, relPath), "utf8");
}

for (const env of ["qa", "prod"]) {
  const composePath = `infra/aws/docker-compose.${env}.yml`;
  const compose = read(composePath);
  const expectedRate = env === "qa" ? "1.0" : "0.2";

  test(`${env.toUpperCase()} compose defines two backend replicas behind the Nginx HA load balancer`, () => {
    assert.match(compose, /\bbackend-1:\s*\n\s*<<: \*[a-z-]+-backend-common/);
    assert.match(compose, /\bbackend-2:\s*\n\s*<<: \*[a-z-]+-backend-common/);
    assert.match(compose, /\bbackend-lb:\s*\n\s*image: nginx:1\.27-alpine/);
    assert.match(compose, /\.\/nginx-ha-lb\.conf:\/etc\/nginx\/conf\.d\/default\.conf:ro/);
    assert.match(compose, /"8080:80"/);
    assert.match(compose, /backend-1:\s*\n\s*condition: service_healthy/);
    assert.match(compose, /backend-2:\s*\n\s*condition: service_healthy/);
    assert.match(compose, /\/actuator\/health \| grep -q/);
  });

  test(`${env.toUpperCase()} compose wires Sentry and contains no Qdrant ghost service`, () => {
    assert.match(compose, /SENTRY_DSN: \$\{SENTRY_DSN:-\}/);
    assert.match(compose, new RegExp(`SENTRY_ENVIRONMENT: \\$\\{SENTRY_ENVIRONMENT:-${env}\\}`));
    assert.match(compose, new RegExp(`SENTRY_TRACES_SAMPLE_RATE: \\$\\{SENTRY_TRACES_SAMPLE_RATE:-${expectedRate.replace(".", "\\.")}\\}`));
    assert.match(compose, /SENTRY_RELEASE: \$\{SENTRY_RELEASE:-espacio-backend-/);
    assert.doesNotMatch(compose, /\bqdrant\b/i);
  });
}

test("Nginx HA config routes to both replicas with passive failover", () => {
  const nginx = read("infra/aws/nginx-ha-lb.conf");
  assert.match(nginx, /upstream espacio_backend_pool/);
  assert.match(nginx, /server backend-1:8080 resolve max_fails=3 fail_timeout=10s;/);
  assert.match(nginx, /server backend-2:8080 resolve max_fails=3 fail_timeout=10s;/);
  assert.match(nginx, /resolver 127\.0\.0\.11 valid=10s ipv6=off;/);
  assert.match(nginx, /proxy_next_upstream error timeout invalid_header http_502 http_503 http_504;/);
  assert.match(nginx, /add_header X-Upstream-Server \$upstream_addr always;/);
});

test("Backend and shell Sentry wiring is present with PII disabled", () => {
  const qa = read("apps/backend/infrastructure/src/main/resources/application-qa.yml");
  const prod = read("apps/backend/infrastructure/src/main/resources/application-prod.yml");
  for (const [profile, sampleRate] of [["qa", "1.0"], ["prod", "0.2"]]) {
    const yml = profile === "qa" ? qa : prod;
    assert.match(yml, /sentry:/);
    assert.match(yml, /dsn: \$\{SENTRY_DSN:\}/);
    assert.match(yml, new RegExp(`traces-sample-rate: \\$\\{SENTRY_TRACES_SAMPLE_RATE:${sampleRate.replace(".", "\\.")}\\}`));
    assert.match(yml, /send-default-pii: false/);
  }

  const shellSentry = read("apps/shell/src/observability/sentry.ts");
  assert.match(shellSentry, /sendDefaultPii: false/);
  assert.match(shellSentry, /browserTracingIntegration/);
  assert.match(read("apps/shell/src/bootstrap.tsx"), /initEspacioSentry\(\)/);
  assert.match(read("apps/shell/src/components/RemoteErrorBoundary.tsx"), /captureRemoteError\(/);
});
