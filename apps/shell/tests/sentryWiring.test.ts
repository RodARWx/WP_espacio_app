import { afterEach, describe, expect, it, vi } from "vitest";

const sentryMocks = vi.hoisted(() => ({
  init: vi.fn(),
  captureException: vi.fn(),
  browserTracingIntegration: vi.fn(() => ({ name: "BrowserTracing" })),
  setTag: vi.fn(),
  setContext: vi.fn(),
}));

vi.mock("@sentry/react", () => ({
  init: sentryMocks.init,
  captureException: sentryMocks.captureException,
  browserTracingIntegration: sentryMocks.browserTracingIntegration,
  withScope: (
    callback: (scope: {
      setTag: typeof sentryMocks.setTag;
      setContext: typeof sentryMocks.setContext;
    }) => void
  ) =>
    callback({
      setTag: sentryMocks.setTag,
      setContext: sentryMocks.setContext,
    }),
}));

import {
  buildEspacioSentryConfig,
  captureRemoteError,
  initEspacioSentry,
  resolveSentryEnvironment,
  resolveSentryTracesSampleRate,
} from "../src/observability/sentry";

const TEST_DSN =
  "https://0123456789abcdef0123456789abcdef@o123456.ingest.us.sentry.io/4500000000000001";

describe("Sentry shell wiring (GPWP-185)", () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it("disables initialization when no DSN is configured", () => {
    expect(buildEspacioSentryConfig({})).toBeNull();
    expect(initEspacioSentry({ VITE_APP_ENV: "qa" })).toBe(false);
    expect(sentryMocks.init).not.toHaveBeenCalled();
  });

  it("does not silently fall back to QA when VITE_APP_ENV is missing or unknown", () => {
    expect(buildEspacioSentryConfig({ VITE_SENTRY_DSN: TEST_DSN })).toBeNull();
    expect(buildEspacioSentryConfig({ VITE_SENTRY_DSN: TEST_DSN, VITE_APP_ENV: "staging-unknown" })).toBeNull();
    expect(initEspacioSentry({ VITE_SENTRY_DSN: TEST_DSN })).toBe(false);
    expect(sentryMocks.init).not.toHaveBeenCalled();
  });

  it("applies QA=1.0 and PROD=0.2 trace sample rates without PII", () => {
    const qa = buildEspacioSentryConfig({
      VITE_SENTRY_DSN: TEST_DSN,
      VITE_APP_ENV: "qa",
      VITE_SENTRY_RELEASE: "espacio-shell@qa",
    });
    const prod = buildEspacioSentryConfig({
      VITE_SENTRY_DSN: TEST_DSN,
      VITE_APP_ENV: "prod",
    });

    expect(qa).toEqual({
      dsn: TEST_DSN,
      environment: "qa",
      tracesSampleRate: 1.0,
      sendDefaultPii: false,
      release: "espacio-shell@qa",
    });
    expect(prod?.environment).toBe("prod");
    expect(prod?.tracesSampleRate).toBe(0.2);
    expect(prod?.sendDefaultPii).toBe(false);
  });

  it("normalizes environment aliases and validates sample-rate overrides", () => {
    expect(resolveSentryEnvironment("production")).toBe("prod");
    expect(resolveSentryEnvironment("development")).toBe("local");
    expect(resolveSentryEnvironment("qa")).toBe("qa");
    expect(resolveSentryEnvironment(undefined)).toBeNull();
    expect(resolveSentryTracesSampleRate("prod", "0.5")).toBe(0.5);
    expect(resolveSentryTracesSampleRate("prod", "2")).toBe(0.2);
    expect(resolveSentryTracesSampleRate("qa", "not-a-number")).toBe(1.0);
  });

  it("initializes Sentry with browser tracing when DSN is present", () => {
    const initialized = initEspacioSentry({
      VITE_SENTRY_DSN: TEST_DSN,
      VITE_APP_ENV: "qa",
    });

    expect(initialized).toBe(true);
    expect(sentryMocks.browserTracingIntegration).toHaveBeenCalledTimes(1);
    expect(sentryMocks.init).toHaveBeenCalledWith(
      expect.objectContaining({
        dsn: TEST_DSN,
        environment: "qa",
        tracesSampleRate: 1.0,
        dataCollection: {
          userInfo: false,
          cookies: false,
          urlQueryParams: false,
          httpHeaders: false,
          httpBodies: [],
          stackFrameVariables: false,
        },
      })
    );
  });

  it("captures remote errors with remote tag and component stack context", () => {
    const error = new Error("remote failed");
    captureRemoteError(error, { componentStack: "\n at CatalogRoutes" }, "mf_catalog");

    expect(sentryMocks.setTag).toHaveBeenCalledWith("remote", "mf_catalog");
    expect(sentryMocks.setContext).toHaveBeenCalledWith("react", {
      componentStack: "\n at CatalogRoutes",
    });
    expect(sentryMocks.captureException).toHaveBeenCalledWith(error);
  });
});
