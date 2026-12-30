#!/usr/bin/env node
import path from "node:path";
import { fileURLToPath } from "node:url";

const DEFAULT_BASE_URL = "http://localhost:8080";
const DEFAULT_TIMEOUT_MS = 10_000;

export function parseArgs(argv = process.argv.slice(2), env = process.env) {
  let baseUrl = env.FUNCTIONAL_BASE_URL || DEFAULT_BASE_URL;
  let timeoutMs = Number(env.FUNCTIONAL_TIMEOUT_MS || DEFAULT_TIMEOUT_MS);

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--base-url" && argv[i + 1]) {
      baseUrl = argv[i + 1];
      i += 1;
    } else if (arg.startsWith("--base-url=")) {
      baseUrl = arg.slice("--base-url=".length);
    } else if (arg === "--timeout-ms" && argv[i + 1]) {
      timeoutMs = Number(argv[i + 1]);
      i += 1;
    } else if (arg.startsWith("--timeout-ms=")) {
      timeoutMs = Number(arg.slice("--timeout-ms=".length));
    }
  }

  return {
    baseUrl: String(baseUrl).replace(/\/+$/, ""),
    timeoutMs: Number.isFinite(timeoutMs) && timeoutMs > 0 ? timeoutMs : DEFAULT_TIMEOUT_MS,
  };
}

async function requestJson(fetchImpl, url, init, timeoutMs) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetchImpl(url, { ...init, signal: controller.signal });
    let body = null;
    const text = await response.text();
    if (text) {
      try {
        body = JSON.parse(text);
      } catch {
        body = text;
      }
    }
    return { status: response.status, headers: response.headers, body };
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Runs offline-safe HTTP functional checks against a running ESPACIO backend.
 * @param {{ baseUrl?: string, fetchImpl?: Function, timeoutMs?: number, logger?: Console }} options
 */
export async function runFunctionalSmoke({
  baseUrl = DEFAULT_BASE_URL,
  fetchImpl = globalThis.fetch,
  timeoutMs = DEFAULT_TIMEOUT_MS,
  logger = console,
} = {}) {
  const normalizedBaseUrl = String(baseUrl).replace(/\/+$/, "");
  const results = [];

  const record = (name, passed, detail) => {
    results.push({ name, passed, detail });
    const status = passed ? "PASS" : "FAIL";
    logger.log(`[${status}] ${name}${detail ? ` — ${detail}` : ""}`);
  };

  try {
    const health = await requestJson(
      fetchImpl,
      `${normalizedBaseUrl}/actuator/health`,
      { method: "GET", headers: { Accept: "application/json" } },
      timeoutMs
    );
    const healthOk =
      health.status === 200 &&
      health.body &&
      typeof health.body === "object" &&
      health.body.status === "UP";
    record(
      "GET /actuator/health returns 200 UP",
      Boolean(healthOk),
      `status=${health.status}, body=${JSON.stringify(health.body)}`
    );

    const publicList = await requestJson(
      fetchImpl,
      `${normalizedBaseUrl}/api/v1/public/properties`,
      { method: "GET", headers: { Accept: "application/json" } },
      timeoutMs
    );
    const listOk =
      publicList.status === 200 &&
      Array.isArray(publicList.body) &&
      publicList.body.length > 0 &&
      typeof publicList.body[0]?.code === "string";
    record(
      "GET /api/v1/public/properties returns seeded public property",
      listOk,
      `status=${publicList.status}, count=${Array.isArray(publicList.body) ? publicList.body.length : "n/a"}`
    );

    const propertyCode = listOk ? publicList.body[0].code : "ESP-11111111";
    const detail = await requestJson(
      fetchImpl,
      `${normalizedBaseUrl}/api/v1/public/properties/${encodeURIComponent(propertyCode)}`,
      { method: "GET", headers: { Accept: "application/json" } },
      timeoutMs
    );
    const detailOk =
      detail.status === 200 &&
      detail.body &&
      detail.body.code === propertyCode &&
      Array.isArray(detail.body.rooms) &&
      detail.body.accessSpecification != null;
    record(
      `GET /api/v1/public/properties/${propertyCode} returns full property sheet`,
      Boolean(detailOk),
      `status=${detail.status}, code=${detail.body?.code ?? "n/a"}`
    );

    const unknown = await requestJson(
      fetchImpl,
      `${normalizedBaseUrl}/api/v1/public/properties/ESP-UNKNOWN`,
      { method: "GET", headers: { Accept: "application/json" } },
      timeoutMs
    );
    record(
      "GET /api/v1/public/properties/ESP-UNKNOWN returns 404",
      unknown.status === 404,
      `status=${unknown.status}`
    );

    const protectedGet = await requestJson(
      fetchImpl,
      `${normalizedBaseUrl}/api/v1/properties`,
      { method: "GET", headers: { Accept: "application/json" } },
      timeoutMs
    );
    record(
      "GET /api/v1/properties rejects anonymous access with 401",
      protectedGet.status === 401,
      `status=${protectedGet.status}`
    );

    const protectedPost = await requestJson(
      fetchImpl,
      `${normalizedBaseUrl}/api/v1/properties`,
      {
        method: "POST",
        headers: { Accept: "application/json", "Content-Type": "application/json" },
        body: JSON.stringify({
          title: "Functional Unauthorized",
          monthlyRentCents: 100000,
        }),
      },
      timeoutMs
    );
    record(
      "POST /api/v1/properties rejects anonymous access with 401",
      protectedPost.status === 401,
      `status=${protectedPost.status}`
    );

    const preflight = await requestJson(
      fetchImpl,
      `${normalizedBaseUrl}/api/v1/properties`,
      {
        method: "OPTIONS",
        headers: {
          Origin: "http://localhost:4321",
          "Access-Control-Request-Method": "GET",
        },
      },
      timeoutMs
    );
    const allowOrigin = preflight.headers?.get?.("access-control-allow-origin");
    record(
      "OPTIONS /api/v1/properties allows configured CORS origin",
      preflight.status >= 200 &&
        preflight.status < 300 &&
        allowOrigin === "http://localhost:4321",
      `status=${preflight.status}, allow-origin=${allowOrigin ?? "missing"}`
    );
  } catch (error) {
    record("Functional smoke execution completes without transport errors", false, error.message);
  }

  return {
    baseUrl: normalizedBaseUrl,
    results,
    passed: results.filter((result) => result.passed).length,
    failed: results.filter((result) => !result.passed).length,
  };
}

const isMain =
  process.argv[1] &&
  path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isMain) {
  const { baseUrl, timeoutMs } = parseArgs();
  const summary = await runFunctionalSmoke({ baseUrl, timeoutMs });
  console.log(`Functional smoke summary: ${summary.passed}/${summary.results.length} passed.`);
  if (summary.failed > 0) {
    process.exit(1);
  }
}
