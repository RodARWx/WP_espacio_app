#!/usr/bin/env node
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const CONFIG_PATH = fileURLToPath(new URL("./site24x7-monitors.json", import.meta.url));

/**
 * Loads the declarative Site24x7 monitor catalog from disk.
 */
export function loadSite24x7Config(configPath = CONFIG_PATH) {
  return JSON.parse(fs.readFileSync(configPath, "utf8"));
}

/**
 * Resolves a ${ENV_VAR} template against process.env with a documented default fallback.
 */
export function resolveEndpointUrl(template, defaultUrl, env = process.env) {
  const placeholder = /^\$\{([A-Z0-9_]+)\}$/.exec(template ?? "");
  const resolved = placeholder
    ? env[placeholder[1]]?.trim() || defaultUrl
    : template?.trim() || defaultUrl;

  if (!resolved) {
    throw new Error(`Missing endpoint URL for template ${template}`);
  }
  const parsed = new URL(resolved);
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    throw new Error(`Unsupported URL protocol for Site24x7 monitor: ${resolved}`);
  }
  return resolved;
}

/**
 * Expands the monitor catalog into concrete monitor definitions using env overrides.
 */
export function resolveSite24x7Monitors(config, env = process.env) {
  const defaults = config.defaults ?? {};
  return config.monitors.map((monitor) => ({
    id: monitor.id,
    displayName: monitor.displayName,
    environment: monitor.environment,
    url: resolveEndpointUrl(monitor.urlTemplate, monitor.defaultUrl, env),
    method: monitor.method ?? defaults.method ?? "GET",
    checkFrequencyMinutes:
      monitor.checkFrequencyMinutes ?? defaults.checkFrequencyMinutes ?? 5,
    timeoutSeconds: monitor.timeoutSeconds ?? defaults.timeoutSeconds ?? 30,
    expectedStatusCodes:
      monitor.expectedStatusCodes ?? defaults.expectedStatusCodes ?? [200],
    responseKeyword: monitor.responseKeyword ?? "",
  }));
}

/**
 * Validates monitor definitions before they are configured in Site24x7.
 */
export function validateSite24x7Monitors(monitors) {
  if (!Array.isArray(monitors) || monitors.length === 0) {
    throw new Error("At least one Site24x7 monitor must be defined");
  }

  const ids = new Set();
  const names = new Set();
  for (const monitor of monitors) {
    if (!monitor.id || !monitor.displayName) {
      throw new Error("Every monitor requires id and displayName");
    }
    if (ids.has(monitor.id)) {
      throw new Error(`Duplicate monitor id: ${monitor.id}`);
    }
    if (names.has(monitor.displayName)) {
      throw new Error(`Duplicate monitor displayName: ${monitor.displayName}`);
    }
    ids.add(monitor.id);
    names.add(monitor.displayName);

    if (!["prod", "qa", "local"].includes(monitor.environment)) {
      throw new Error(`Unsupported monitor environment: ${monitor.environment}`);
    }
    const url = new URL(monitor.url);
    if (monitor.environment === "prod" && url.protocol !== "https:") {
      throw new Error(`PROD monitor must use HTTPS: ${monitor.url}`);
    }
    if (!Array.isArray(monitor.expectedStatusCodes) || monitor.expectedStatusCodes.length === 0) {
      throw new Error(`Monitor ${monitor.id} requires expectedStatusCodes`);
    }
    if (!Number.isFinite(monitor.checkFrequencyMinutes) || monitor.checkFrequencyMinutes <= 0) {
      throw new Error(`Monitor ${monitor.id} has invalid checkFrequencyMinutes`);
    }
    if (!Number.isFinite(monitor.timeoutSeconds) || monitor.timeoutSeconds <= 0) {
      throw new Error(`Monitor ${monitor.id} has invalid timeoutSeconds`);
    }
  }
  return monitors;
}

/**
 * Converts a resolved monitor definition into a Site24x7 URL monitor payload.
 * Credentials and notification profiles are supplied externally at activation time.
 */
export function buildSite24x7MonitorPayload(monitor) {
  const payload = {
    display_name: monitor.displayName,
    type: "URL",
    website: monitor.url,
    check_frequency: String(monitor.checkFrequencyMinutes),
    timeout: monitor.timeoutSeconds,
    http_method: monitor.method,
    status_code: monitor.expectedStatusCodes.join(","),
    environment: monitor.environment,
  };
  if (monitor.responseKeyword) {
    payload.keyword = monitor.responseKeyword;
  }
  return payload;
}

export function runVerify(config = loadSite24x7Config(), env = process.env) {
  const monitors = validateSite24x7Monitors(resolveSite24x7Monitors(config, env));
  return {
    monitors,
    payloads: monitors.map(buildSite24x7MonitorPayload),
  };
}

const isMain =
  process.argv[1] &&
  path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isMain) {
  const result = runVerify();
  if (process.argv.includes("--print-payloads")) {
    console.log(JSON.stringify(result.payloads, null, 2));
  } else {
    console.log(
      `[PASS] Site24x7 monitor catalog verified: ${result.monitors.length} monitor(s) across QA/PROD.`
    );
  }
}
