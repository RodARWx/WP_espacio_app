import { resolveGatewayConfig } from "../config/gatewayConfig";
import { useShellStore } from "../stores/useShellStore";

export interface ProblemDetailError {
  title?: string;
  status?: number;
  detail?: string;
  errorCode?: string;
}

export class GatewayHttpError extends Error {
  readonly status: number;
  readonly errorCode?: string;

  constructor(message: string, status: number, errorCode?: string) {
    super(message);
    this.name = "GatewayHttpError";
    this.status = status;
    this.errorCode = errorCode;
  }
}

function createCorrelationId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `espacio-${Date.now()}`;
}

/**
 * CORS-compliant HTTP client targeting the Spring Cloud API Gateway.
 * Injects Keycloak Bearer JWT from Zustand authSession and X-Correlation-ID.
 */
export class GatewayClient {
  private readonly baseUrl: string;
  private readonly fetchFn: typeof fetch;

  constructor(
    baseUrl: string = resolveGatewayConfig().gatewayBaseUrl,
    fetchFn: typeof fetch = (input, init) => fetch(input, init)
  ) {
    this.baseUrl = baseUrl.replace(/\/+$/, "");
    this.fetchFn = fetchFn;
  }

  getBaseUrl(): string {
    return this.baseUrl;
  }

  async request<T>(path: string, init: RequestInit = {}): Promise<T> {
    const normalizedPath = path.startsWith("/") ? path : `/${path}`;
    const url = `${this.baseUrl}${normalizedPath}`;
    const accessToken = useShellStore.getState().authSession.accessToken;

    const headers = new Headers(init.headers);
    headers.set("Accept", "application/json");
    headers.set("X-Correlation-ID", createCorrelationId());

    if (init.body && !headers.has("Content-Type")) {
      headers.set("Content-Type", "application/json");
    }

    if (accessToken && !headers.has("Authorization")) {
      headers.set("Authorization", `Bearer ${accessToken}`);
    }

    const response = await this.fetchFn(url, {
      ...init,
      headers,
      mode: "cors",
    });

    if (!response.ok) {
      let problem: ProblemDetailError | null = null;
      try {
        problem = (await response.json()) as ProblemDetailError;
      } catch {
        problem = null;
      }
      const message =
        problem?.detail ||
        problem?.title ||
        `Gateway request failed with HTTP ${response.status}`;
      throw new GatewayHttpError(message, response.status, problem?.errorCode);
    }

    return (await response.json()) as T;
  }
}
