import test from "node:test";
import assert from "node:assert/strict";
import {
  buildSite24x7MonitorPayload,
  loadSite24x7Config,
  resolveEndpointUrl,
  resolveSite24x7Monitors,
  runVerify,
  validateSite24x7Monitors,
} from "./site24x7-wiring.mjs";

test("Site24x7 catalog resolves QA and PROD endpoints with env overrides", () => {
  const config = loadSite24x7Config();
  const monitors = resolveSite24x7Monitors(config, {
    PROD_SHELL_URL: "https://app.espacio.app/",
    PROD_API_HEALTH_URL: "https://api.espacio.app/actuator/health",
  });

  const prodShell = monitors.find((m) => m.id === "prod-shell");
  const prodHealth = monitors.find((m) => m.id === "prod-api-health");
  const qaHealth = monitors.find((m) => m.id === "qa-api-health");

  assert.equal(prodShell.url, "https://app.espacio.app/");
  assert.equal(prodHealth.responseKeyword, '"status":"UP"');
  assert.equal(qaHealth.environment, "qa");
  assert.ok(monitors.filter((m) => m.environment === "prod").length >= 3);
});

test("validateSite24x7Monitors rejects duplicate ids, insecure PROD URLs and empty lists", () => {
  const base = {
    id: "prod-api",
    displayName: "PROD API",
    environment: "prod",
    url: "https://api.espacio.app/actuator/health",
    method: "GET",
    checkFrequencyMinutes: 5,
    timeoutSeconds: 30,
    expectedStatusCodes: [200],
    responseKeyword: '"status":"UP"',
  };

  assert.doesNotThrow(() => validateSite24x7Monitors([base]));
  assert.throws(() => validateSite24x7Monitors([]), /At least one/);
  assert.throws(
    () => validateSite24x7Monitors([base, { ...base, displayName: "Other" }]),
    /Duplicate monitor id/
  );
  assert.throws(
    () => validateSite24x7Monitors([{ ...base, url: "http://api.espacio.app/actuator/health" }]),
    /must use HTTPS/
  );
  assert.throws(
    () =>
      validateSite24x7Monitors([
        { ...base, id: "qa-api", displayName: "QA API", environment: "qa", url: "http://api.qa.espacio.app/actuator/health" },
      ]),
    /QA monitor must use HTTPS/
  );
});

test("buildSite24x7MonitorPayload includes keyword and status expectations", () => {
  const payload = buildSite24x7MonitorPayload({
    displayName: "ESPACIO PROD - API Health",
    environment: "prod",
    url: "https://api.espacio.app/actuator/health",
    method: "GET",
    checkFrequencyMinutes: 5,
    timeoutSeconds: 30,
    expectedStatusCodes: [200],
    responseKeyword: '"status":"UP"',
  });

  assert.equal(payload.display_name, "ESPACIO PROD - API Health");
  assert.equal(payload.website, "https://api.espacio.app/actuator/health");
  assert.equal(payload.keyword, '"status":"UP"');
  assert.equal(payload.status_code, "200");
});

test("resolveEndpointUrl rejects unsupported protocols and missing URLs", () => {
  assert.equal(
    resolveEndpointUrl("${PROD_SHELL_URL}", "https://espacio.app", {}),
    "https://espacio.app"
  );
  assert.throws(() => resolveEndpointUrl("${PROD_SHELL_URL}", "ftp://espacio.app", {}));
  assert.throws(() => resolveEndpointUrl("", "", {}), /Missing endpoint URL/);
});

test("runVerify validates the checked-in monitor catalog", () => {
  const result = runVerify();
  assert.ok(result.monitors.length >= 4);
  assert.equal(result.payloads.length, result.monitors.length);
});
