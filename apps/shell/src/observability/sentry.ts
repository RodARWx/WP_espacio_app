import type { ErrorInfo } from "react";
import * as Sentry from "@sentry/react";

/**
 * Trace sample-rate policy per deployment environment (aligned with GPWP-93 contract).
 */
export const SENTRY_SAMPLE_RATES = {
  local: 1.0,
  qa: 1.0,
  prod: 0.2,
} as const;

export type EspacioSentryEnvironment = keyof typeof SENTRY_SAMPLE_RATES;

export interface SentryBuildEnv {
  VITE_SENTRY_DSN?: string;
  VITE_APP_ENV?: string;
  VITE_SENTRY_TRACES_SAMPLE_RATE?: string;
  VITE_SENTRY_RELEASE?: string;
}

export interface EspacioSentryConfig {
  dsn: string;
  environment: EspacioSentryEnvironment;
  tracesSampleRate: number;
  /** Mirrors the shared GPWP-93 contract; mapped to dataCollection.userInfo=false on JS SDK v11. */
  sendDefaultPii: false;
  release?: string;
}

/**
 * Normalizes build-time environment names to the supported Sentry environments.
 * Returns null for missing/unknown values instead of silently defaulting to QA.
 */
export function resolveSentryEnvironment(rawEnv?: string): EspacioSentryEnvironment | null {
  const normalized = rawEnv?.trim().toLowerCase();
  if (normalized === "prod" || normalized === "production") return "prod";
  if (normalized === "local" || normalized === "development") return "local";
  if (normalized === "qa" || normalized === "staging") return "qa";
  return null;
}

/**
 * Resolves the trace sample rate from an optional numeric override, falling back to the environment policy.
 */
export function resolveSentryTracesSampleRate(
  environment: EspacioSentryEnvironment,
  rawOverride?: string
): number {
  if (rawOverride !== undefined && rawOverride.trim() !== "") {
    const parsed = Number(rawOverride);
    if (Number.isFinite(parsed) && parsed >= 0 && parsed <= 1) {
      return parsed;
    }
  }
  return SENTRY_SAMPLE_RATES[environment];
}

/**
 * Builds a validated Sentry config from Vite env vars. Returns null when no DSN is configured
 * so local/CI builds without credentials stay silent and do not send events.
 */
export function buildEspacioSentryConfig(
  env: SentryBuildEnv = import.meta.env as unknown as SentryBuildEnv
): EspacioSentryConfig | null {
  const dsn = env.VITE_SENTRY_DSN?.trim();
  if (!dsn) return null;

  const environment = resolveSentryEnvironment(env.VITE_APP_ENV);
  if (!environment) {
    console.warn("Sentry disabled: VITE_APP_ENV must be explicitly set to qa, prod or local.");
    return null;
  }
  const config: EspacioSentryConfig = {
    dsn,
    environment,
    tracesSampleRate: resolveSentryTracesSampleRate(
      environment,
      env.VITE_SENTRY_TRACES_SAMPLE_RATE
    ),
    sendDefaultPii: false,
  };

  const release = env.VITE_SENTRY_RELEASE?.trim();
  if (release) {
    config.release = release;
  }
  return config;
}

/**
 * Initializes Sentry for the host shell when VITE_SENTRY_DSN is configured at build time.
 */
export function initEspacioSentry(
  env: SentryBuildEnv = import.meta.env as unknown as SentryBuildEnv
): boolean {
  const config = buildEspacioSentryConfig(env);
  if (!config) return false;

  Sentry.init({
    dsn: config.dsn,
    environment: config.environment,
    release: config.release,
    integrations: [Sentry.browserTracingIntegration()],
    tracesSampleRate: config.tracesSampleRate,
    // Sentry JS v11 replaced sendDefaultPii with per-category dataCollection.
    // Disable PII/credential-bearing sources (OAuth PKCE query params, cookies, bodies).
    dataCollection: {
      userInfo: false,
      cookies: false,
      urlQueryParams: false,
      httpHeaders: false,
      httpBodies: [],
      stackFrameVariables: false,
    },
    initialScope: {
      tags: {
        service: "espacio-shell",
      },
    },
  });
  return true;
}

/**
 * Captures federated remote rendering errors with remote identity and component stack context.
 */
export function captureRemoteError(
  error: Error,
  info: ErrorInfo,
  remoteName: string
): void {
  Sentry.withScope((scope) => {
    scope.setTag("remote", remoteName);
    scope.setContext("react", {
      componentStack: info.componentStack ?? "",
    });
    Sentry.captureException(error);
  });
}
