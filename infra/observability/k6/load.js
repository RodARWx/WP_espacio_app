import http from "k6/http";
import { check, sleep } from "k6";
import {
  COMMON_THRESHOLDS,
  jsonHeaders,
  resolveBaseUrl,
  resolvePropertyCode,
} from "./shared.js";

const PROFILES = {
  // Fast profile used by GitHub Actions pull-request/merge pipeline.
  ci: {
    stages: [
      { duration: "3s", target: 5 },
      { duration: "10s", target: 5 },
      { duration: "3s", target: 0 },
    ],
    thresholds: COMMON_THRESHOLDS,
  },
  // Default sustained load profile for manual QA/staging runs.
  load: {
    stages: [
      { duration: "15s", target: 10 },
      { duration: "30s", target: 10 },
      { duration: "10s", target: 0 },
    ],
    thresholds: COMMON_THRESHOLDS,
  },
  // Higher concurrency profile for capacity checks.
  stress: {
    stages: [
      { duration: "15s", target: 25 },
      { duration: "30s", target: 25 },
      { duration: "10s", target: 0 },
    ],
    thresholds: COMMON_THRESHOLDS,
  },
};

export const options = (() => {
  const profileName = (__ENV.K6_PROFILE || "load").toLowerCase();
  const selected = PROFILES[profileName] || PROFILES.load;
  const baseUrl = resolveBaseUrl(__ENV);
  return {
    scenarios: {
      public_api: {
        executor: "ramping-vus",
        stages: selected.stages,
        gracefulRampDown: "5s",
        tags: { target: baseUrl },
      },
    },
    thresholds: selected.thresholds,
  };
})();

export default function () {
  const baseUrl = resolveBaseUrl(__ENV);
  const propertyCode = resolvePropertyCode(__ENV);

  const health = http.get(`${baseUrl}/actuator/health`, {
    headers: jsonHeaders(),
    tags: { endpoint: "health" },
  });
  check(health, {
    "health responds 200": (r) => r.status === 200,
    "health payload status is UP": (r) => {
      try {
        return r.json().status === "UP";
      } catch (_error) {
        return false;
      }
    },
  });

  const list = http.get(`${baseUrl}/api/v1/public/properties`, {
    headers: jsonHeaders(),
    tags: { endpoint: "public_properties" },
  });
  check(list, {
    "public catalog responds 200": (r) => r.status === 200,
    "public catalog returns array": (r) => {
      try {
        const body = r.json();
        return Array.isArray(body) && body.length > 0;
      } catch (_error) {
        return false;
      }
    },
  });

  const detail = http.get(
    `${baseUrl}/api/v1/public/properties/${propertyCode}`,
    {
      headers: jsonHeaders(),
      tags: { endpoint: "public_property_detail" },
    }
  );
  check(detail, {
    "public QR detail responds 200": (r) => r.status === 200,
    "public QR detail returns requested code": (r) => {
      try {
        return r.json().code === propertyCode;
      } catch (_error) {
        return false;
      }
    },
  });

  sleep(1);
}
