#!/usr/bin/env node
import assert from "node:assert/strict";
import crypto from "node:crypto";
import path from "node:path";
import { fileURLToPath } from "node:url";

/**
 * Sample-rate policy per deployment environment (1.0 in QA per GPWP-93 / Req #16).
 */
export const ENV_SAMPLE_RATES = {
  qa: 1.0,
  prod: 0.2,
  local: 1.0,
};

/**
 * Parses and validates a Sentry DSN into its ingestion components.
 */
export function parseSentryDsn(dsn) {
  if (!dsn || typeof dsn !== "string") {
    throw new Error("SENTRY_DSN is required and must be a non-empty string");
  }
  const url = new URL(dsn);
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported DSN protocol: ${url.protocol}`);
  }
  const publicKey = url.username;
  const projectId = url.pathname.replace(/^\/+/, "");
  if (!publicKey || !projectId || !/^\d+$/.test(projectId)) {
    throw new Error("Invalid Sentry DSN format: expected https://<publicKey>@<host>/<numericProjectId>");
  }
  return {
    dsn,
    protocol: url.protocol,
    publicKey,
    host: url.host,
    projectId,
    envelopeUrl: `${url.protocol}//${url.host}/api/${projectId}/envelope/`,
  };
}

/**
 * Builds validated SDK configuration contracts for backend (Spring Boot) or frontend (React).
 */
export function buildSentryConfig({ target, dsn, environment = "qa" }) {
  const parsed = parseSentryDsn(dsn);
  const tracesSampleRate = ENV_SAMPLE_RATES[environment] ?? 1.0;

  return {
    target,
    dsn: parsed.dsn,
    environment,
    tracesSampleRate,
    sendDefaultPii: false,
  };
}

/**
 * Builds a Sentry Envelope payload for a smoke-test error event.
 */
export function buildErrorEnvelope(parsedDsn, message = "ESPACIO QA Sentry wiring smoke test error", environment = "qa") {
  const eventId = crypto.randomUUID().replace(/-/g, "");
  const sentAt = new Date().toISOString();

  const header = JSON.stringify({
    event_id: eventId,
    sent_at: sentAt,
    dsn: parsedDsn.dsn,
  });
  const itemHeader = JSON.stringify({ type: "event" });
  const eventPayload = JSON.stringify({
    event_id: eventId,
    timestamp: Math.floor(Date.now() / 1000),
    platform: "node",
    level: "error",
    environment,
    logger: "espacio.qa.smoke-test",
    message: { formatted: message },
    tags: {
      ticket: "GPWP-93",
      service: "espacio-qa-smoke",
    },
  });

  return {
    eventId,
    body: `${header}\n${itemHeader}\n${eventPayload}\n`,
  };
}

/**
 * Dispatches a test error event to the Sentry Envelope API using an injected fetchFn.
 */
export async function sendTestErrorEvent(dsn, options = {}, fetchFn = fetch) {
  const parsed = parseSentryDsn(dsn);
  const environment = options.environment || "qa";
  const envelope = buildErrorEnvelope(parsed, options.message, environment);

  const res = await fetchFn(parsed.envelopeUrl, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-sentry-envelope",
      "X-Sentry-Auth": `Sentry sentry_version=7, sentry_key=${parsed.publicKey}, sentry_client=espacio-qa-smoke/1.0`,
    },
    body: envelope.body,
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Sentry envelope dispatch failed: HTTP ${res.status} - ${errText}`);
  }

  return {
    status: res.status,
    eventId: envelope.eventId,
    envelopeUrl: parsed.envelopeUrl,
    environment,
  };
}

/**
 * Offline self-test verifying DSN parsing, QA tracesSampleRate=1.0, and envelope dispatch contract.
 */
export async function verifyContract() {
  const sampleDsn = "https://0123456789abcdef0123456789abcdef@o123456.ingest.us.sentry.io/4500000000000001";
  const parsed = parseSentryDsn(sampleDsn);
  assert.equal(parsed.projectId, "4500000000000001");
  assert.equal(parsed.envelopeUrl, "https://o123456.ingest.us.sentry.io/api/4500000000000001/envelope/");

  const beQa = buildSentryConfig({ target: "backend", dsn: sampleDsn, environment: "qa" });
  const feQa = buildSentryConfig({ target: "frontend", dsn: sampleDsn, environment: "qa" });
  const beProd = buildSentryConfig({ target: "backend", dsn: sampleDsn, environment: "prod" });
  assert.equal(beQa.tracesSampleRate, 1.0);
  assert.equal(feQa.tracesSampleRate, 1.0);
  assert.equal(beProd.tracesSampleRate, 0.2);
  assert.equal(beQa.sendDefaultPii, false);

  let capturedRequest = null;
  const mockFetch = async (url, init) => {
    capturedRequest = { url, init };
    return { ok: true, status: 200, text: async () => "{}" };
  };

  const result = await sendTestErrorEvent(sampleDsn, { environment: "qa" }, mockFetch);
  assert.equal(result.status, 200);
  assert.ok(capturedRequest.url.endsWith("/api/4500000000000001/envelope/"));
  assert.ok(capturedRequest.init.body.includes('"environment":"qa"'));

  console.log("[PASS] Sentry QA contract verified: DSN parser, tracesSampleRate=1.0 (QA) / 0.2 (PROD), and envelope dispatch.");
}

const isMain =
  process.argv[1] &&
  path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));
if (isMain) {
  const args = new Set(process.argv.slice(2));
  if (args.has("--send-test")) {
    const dsn = process.env.SENTRY_DSN;
    const message = process.env.SENTRY_TEST_MESSAGE || `Sentry test error ${Date.now()}`;
    const res = await sendTestErrorEvent(dsn, {
      environment: process.env.SENTRY_ENVIRONMENT || "qa",
      message,
    });
    console.log(`[PASS] Dispatched Sentry test event ${res.eventId} ("${message}") to ${res.envelopeUrl} (HTTP ${res.status})`);
  } else {
    await verifyContract();
  }
}
