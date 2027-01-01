import test from "node:test";
import assert from "node:assert/strict";
import { parseArgs, runFunctionalSmoke } from "./functional-api-smoke.mjs";

function mockResponse(status, body, headers = {}) {
  const normalizedHeaders = new Headers(headers);
  return {
    status,
    headers: normalizedHeaders,
    text: async () => (body === undefined ? "" : JSON.stringify(body)),
  };
}

function createFetchMock(overrides = {}) {
  return async (url, init = {}) => {
    const { pathname } = new URL(url);
    const method = init.method || "GET";

    if (method === "GET" && pathname === "/actuator/health") {
      return overrides.health ?? mockResponse(200, { status: "UP" });
    }
    if (method === "GET" && pathname === "/api/v1/public/properties") {
      return (
        overrides.list ??
        mockResponse(200, [
          {
            code: "ESP-11111111",
            propertyId: "11111111-1111-4111-8111-111111111111",
            title: "Local Comercial La Carolina 120m2",
          },
        ])
      );
    }
    if (method === "GET" && pathname === "/api/v1/public/properties/ESP-11111111") {
      return (
        overrides.detail ??
        mockResponse(200, {
          code: "ESP-11111111",
          rooms: [{ name: "Main Hall" }],
          accessSpecification: { mainDoorWidth: 1.4 },
        })
      );
    }
    if (method === "GET" && pathname === "/api/v1/public/properties/ESP-UNKNOWN") {
      return mockResponse(404, { errorCode: "PROPERTY_NOT_FOUND" });
    }
    if (pathname === "/api/v1/properties" && method === "OPTIONS") {
      return mockResponse(200, "", {
        "access-control-allow-origin": "http://localhost:4321",
      });
    }
    if (pathname === "/api/v1/properties" && (method === "GET" || method === "POST")) {
      return mockResponse(401, { title: "Unauthorized", status: 401 });
    }
    return mockResponse(500, { error: "unexpected route" });
  };
}

const silentLogger = { log: () => {} };

test("parseArgs reads --base-url and strips trailing slashes", () => {
  const parsed = parseArgs(["--base-url", "http://localhost:9000/", "--timeout-ms", "2500"], {});
  assert.equal(parsed.baseUrl, "http://localhost:9000");
  assert.equal(parsed.timeoutMs, 2500);
});

test("runFunctionalSmoke passes against expected backend contract", async () => {
  const summary = await runFunctionalSmoke({
    baseUrl: "http://localhost:8080",
    fetchImpl: createFetchMock(),
    logger: silentLogger,
  });
  assert.equal(summary.failed, 0);
  assert.equal(summary.passed, 7);
});

test("runFunctionalSmoke fails when health is DOWN", async () => {
  const summary = await runFunctionalSmoke({
    baseUrl: "http://localhost:8080",
    fetchImpl: createFetchMock({
      health: mockResponse(503, { status: "DOWN" }),
    }),
    logger: silentLogger,
  });
  assert.equal(summary.failed, 1);
  assert.equal(
    summary.results.find((result) => result.name.includes("/actuator/health")).passed,
    false
  );
});

test("runFunctionalSmoke reports transport failures as failed check", async () => {
  const summary = await runFunctionalSmoke({
    baseUrl: "http://localhost:8080",
    fetchImpl: async () => {
      throw new Error("connect ECONNREFUSED");
    },
    logger: silentLogger,
  });
  assert.equal(summary.failed, 1);
  assert.match(summary.results[0].detail, /ECONNREFUSED/);
});
