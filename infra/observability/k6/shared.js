/**
 * Shared k6 helpers for ESPACIO API smoke and load tests.
 * Environment variables:
 * - BASE_URL: target API origin (default http://localhost:8080)
 * - PROPERTY_CODE: public property QR code used for detail requests
 */
export const DEFAULT_BASE_URL = "http://localhost:8080";
export const DEFAULT_PROPERTY_CODE = "ESP-11111111";

export function resolveBaseUrl(env = {}) {
  const raw = env.BASE_URL || DEFAULT_BASE_URL;
  return String(raw).replace(/\/+$/, "");
}

export function resolvePropertyCode(env = {}) {
  return env.PROPERTY_CODE || DEFAULT_PROPERTY_CODE;
}

export function jsonHeaders(extra = {}) {
  return {
    Accept: "application/json",
    ...extra,
  };
}

export const COMMON_THRESHOLDS = {
  http_req_failed: ["rate<0.01"],
  http_req_duration: ["p(95)<750", "p(99)<1500"],
  checks: ["rate>0.99"],
};
