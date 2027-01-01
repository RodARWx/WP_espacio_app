import http from "k6/http";
import { check, sleep } from "k6";
import { jsonHeaders, resolveBaseUrl, resolvePropertyCode } from "./shared.js";

http.setResponseCallback(http.expectedStatuses(200, 401, 404));

export const options = {
  vus: 1,
  iterations: 3,
  thresholds: {
    http_req_failed: ["rate<0.01"],
    http_req_duration: ["p(95)<750", "p(99)<1500"],
    checks: ["rate>0.99"],
  },
};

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
    "public catalog returns properties": (r) => {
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
    "public QR detail matches requested code": (r) => {
      try {
        return r.json().code === propertyCode;
      } catch (_error) {
        return false;
      }
    },
  });

  const unknown = http.get(
    `${baseUrl}/api/v1/public/properties/ESP-UNKNOWN`,
    {
      headers: jsonHeaders(),
      tags: { endpoint: "public_property_not_found" },
    }
  );
  check(unknown, {
    "unknown public QR returns 404": (r) => r.status === 404,
  });

  const protectedCatalog = http.get(`${baseUrl}/api/v1/properties`, {
    headers: jsonHeaders(),
    tags: { endpoint: "protected_properties" },
  });
  check(protectedCatalog, {
    "protected catalog rejects anonymous access with 401": (r) =>
      r.status === 401,
  });

  sleep(1);
}
