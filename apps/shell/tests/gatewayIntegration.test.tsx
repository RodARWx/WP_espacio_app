import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { GatewayClient, GatewayHttpError } from "../src/adapters/GatewayClient";
import { HttpCatalogRepository } from "../src/adapters/HttpCatalogRepository";
import { resolveGatewayConfig } from "../src/config/gatewayConfig";
import { usePropertyCatalog } from "../src/hooks/usePropertyCatalog";
import type { CatalogRepository } from "../src/ports/CatalogRepository";
import { useShellStore } from "../src/stores/useShellStore";

function createWrapper() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
}

describe("Live API Gateway Integration (GPWP-110)", () => {
  afterEach(() => {
    useShellStore.getState().clearAuthSession();
    useShellStore.getState().resetFilters();
    useShellStore.getState().setSelectedPropertyId(null);
    vi.restoreAllMocks();
  });

  it("resolves QA and PROD Gateway URLs from Vite environment variables", () => {
    const qa = resolveGatewayConfig({ VITE_API_GATEWAY_URL: "https://api.qa.espacio.app/" });
    const prod = resolveGatewayConfig({ VITE_API_GATEWAY_URL: "https://api.espacio.app" });

    expect(qa.gatewayBaseUrl).toBe("https://api.qa.espacio.app");
    expect(prod.gatewayBaseUrl).toBe("https://api.espacio.app");
  });

  it("attaches Bearer JWT from Zustand, X-Correlation-ID, and CORS mode to Gateway requests", async () => {
    useShellStore.getState().setAuthSession({
      isAuthenticated: true,
      accessToken: "jwt-qa-token-123",
    });

    const mockFetch = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({ items: [], page: 0, size: 20, totalElements: 0 }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      )
    );

    const client = new GatewayClient("https://api.qa.espacio.app", mockFetch);
    const repo = new HttpCatalogRepository(client);
    await repo.listProperties({ zone: "Quito Norte" });

    expect(mockFetch).toHaveBeenCalledTimes(1);
    const [url, init] = mockFetch.mock.calls[0] as [string, RequestInit];
    const headers = init.headers as Headers;

    expect(url).toBe("https://api.qa.espacio.app/api/v1/properties?zone=Quito+Norte");
    expect(init.mode).toBe("cors");
    expect(headers.get("Authorization")).toBe("Bearer jwt-qa-token-123");
    expect(headers.get("X-Correlation-ID")).toBeTruthy();
  });

  it("parses RFC 7807 ProblemDetail error responses from the Gateway", async () => {
    const mockFetch = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          title: "Forbidden Role",
          status: 403,
          detail: "Only authenticated users with ROLE_LANDLORD may create properties.",
          errorCode: "FORBIDDEN_ROLE",
        }),
        { status: 403, headers: { "Content-Type": "application/problem+json" } }
      )
    );

    const client = new GatewayClient("https://api.espacio.app", mockFetch);
    await expect(client.request("/api/v1/properties")).rejects.toMatchObject({
      name: "GatewayHttpError",
      status: 403,
      errorCode: "FORBIDDEN_ROLE",
      message: "Only authenticated users with ROLE_LANDLORD may create properties.",
    } satisfies Partial<GatewayHttpError>);
  });

  it("fetches live properties via TanStack Query and syncs filter/selection via Zustand", async () => {
    const mockRepo: CatalogRepository = {
      listProperties: vi.fn().mockResolvedValue({
        items: [
          {
            propertyId: "550e8400-e29b-41d4-a716-446655440000",
            ownerId: "71202000-d7e3-4d2b-80f4-fa6ef57dca26",
            title: "Estudio Norte",
            zone: "Quito Norte",
            monthlyRent: 450,
            status: "AVAILABLE",
            updatedAt: "2026-12-07T18:00:00Z",
          },
        ],
        page: 0,
        size: 20,
        totalElements: 1,
      }),
    };

    const { result } = renderHook(() => usePropertyCatalog(mockRepo), {
      wrapper: createWrapper(),
    });

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    expect(result.current.items).toHaveLength(1);
    expect(result.current.totalElements).toBe(1);

    act(() => {
      result.current.setSelectedPropertyId("550e8400-e29b-41d4-a716-446655440000");
    });

    expect(result.current.selectedPropertyId).toBe(
      "550e8400-e29b-41d4-a716-446655440000"
    );
  });
});
