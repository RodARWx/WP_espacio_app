import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { GatewayClient, GatewayHttpError } from "../src/adapters/GatewayClient";
import { HttpCatalogRepository } from "../src/adapters/HttpCatalogRepository";
import { HttpVisitSchedulingRepository } from "../src/adapters/HttpVisitSchedulingRepository";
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

describe("Live API Gateway Integration (GPWP-110 / GPWP-157)", () => {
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

  it("uses public catalog endpoint without Authorization when browsing as guest", async () => {
    const mockFetch = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify([
          {
            code: "ESP-11111111",
            propertyId: "11111111-1111-4111-8111-111111111111",
            title: "Local Comercial La Carolina 120m2",
            zone: "La Carolina, Quito",
            propertyKind: "COMMERCIAL_RETAIL",
            monthlyRentCents: 145000,
            status: "AVAILABLE",
          },
        ]),
        { status: 200, headers: { "Content-Type": "application/json" } }
      )
    );

    const client = new GatewayClient("https://api.espacio.app", mockFetch);
    const repo = new HttpCatalogRepository(client);
    const page = await repo.listProperties();

    expect(mockFetch).toHaveBeenCalledTimes(1);
    const [url, init] = mockFetch.mock.calls[0] as [string, RequestInit];
    const headers = init.headers as Headers;

    expect(url).toBe("https://api.espacio.app/api/v1/public/properties");
    expect(headers.get("Authorization")).toBeNull();
    expect(page.totalElements).toBe(1);
    expect(page.items[0].ownerId).toBe("verified-landlord");
    expect(useShellStore.getState().authSession.lastAuthError).toBeNull();
  });

  it("attaches Bearer JWT from Zustand, X-Correlation-ID, and CORS mode to Gateway requests", async () => {
    useShellStore.getState().setAuthSession({
      isAuthenticated: true,
      accessToken: "jwt-qa-token-123",
    });

    const mockFetch = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify([]),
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

  it("maps PropertyResponse[] arrays from PropertyCrudController and filters DELETED/zone", async () => {
    const mockFetch = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify([
          {
            propertyId: "11111111-1111-4111-8111-111111111111",
            landlordId: "landlord-demo-01",
            title: "Local Comercial La Carolina 120m2",
            zone: "La Carolina, Quito",
            propertyKind: "COMMERCIAL_RETAIL",
            monthlyRentCents: 145000,
            status: "AVAILABLE",
            audit: {
              userId: "landlord-demo-01",
              createdAt: "2026-12-14T10:00:00Z",
              updatedAt: "2026-12-14T12:00:00Z",
              updatedBy: "landlord-demo-01",
              recordStatus: "ACTIVE",
              deletedAt: null,
            },
          },
          {
            propertyId: "22222222-2222-4222-8222-222222222222",
            landlordId: "landlord-demo-02",
            title: "Estudio Creativo Cumbaya 85m2",
            zone: "Cumbaya, Quito",
            propertyKind: "WAREHOUSE_STUDIO",
            monthlyRentCents: 185000,
            status: "AVAILABLE",
            audit: {
              updatedAt: "2026-12-14T13:00:00Z",
            },
          },
          {
            propertyId: "33333333-3333-4333-8333-333333333333",
            landlordId: "landlord-demo-03",
            title: "Bodega Eliminada La Carolina",
            zone: "La Carolina, Quito",
            monthlyRentCents: 99000,
            status: "DELETED",
            audit: {
              updatedAt: "2026-12-14T14:00:00Z",
            },
          },
        ]),
        { status: 200, headers: { "Content-Type": "application/json" } }
      )
    );

    const repo = new HttpCatalogRepository(new GatewayClient("https://api.qa.espacio.app", mockFetch));
    const page = await repo.listProperties({ zone: "carolina" });

    expect(page.totalElements).toBe(1);
    expect(page.items).toHaveLength(1);
    expect(page.items[0]).toEqual({
      propertyId: "11111111-1111-4111-8111-111111111111",
      ownerId: "landlord-demo-01",
      title: "Local Comercial La Carolina 120m2",
      zone: "La Carolina, Quito",
      propertyKind: "COMMERCIAL_RETAIL",
      monthlyRent: 1450,
      monthlyRentCents: 145000,
      status: "AVAILABLE",
      updatedAt: "2026-12-14T12:00:00Z",
    });
  });

  it("records lastAuthError on 401 with empty body and clears it after a 200 response", async () => {
    const mockFetch = vi
      .fn()
      .mockResolvedValueOnce(new Response("", { status: 401 }))
      .mockResolvedValueOnce(new Response(JSON.stringify([]), { status: 200 }));

    const client = new GatewayClient("https://api.qa.espacio.app", mockFetch);

    await expect(client.request("/api/v1/properties")).rejects.toMatchObject({
      name: "GatewayHttpError",
      status: 401,
      message: expect.stringContaining("Authentication required (401)"),
    });
    expect(useShellStore.getState().authSession.lastAuthError).toContain("401");

    await expect(client.request("/api/v1/properties")).resolves.toEqual([]);
    expect(useShellStore.getState().authSession.lastAuthError).toBeNull();
  });

  it("parses RFC 7807 ProblemDetail 403 responses and records lastAuthError", async () => {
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
    expect(useShellStore.getState().authSession.lastAuthError).toBe(
      "Only authenticated users with ROLE_LANDLORD may create properties."
    );
  });

  it("maps 401/403 in HttpVisitSchedulingRepository and omits non-CORS X-Request-Id header", async () => {
    const fetch401 = vi.fn().mockResolvedValue(new Response("", { status: 401 }));
    const repo401 = new HttpVisitSchedulingRepository(
      new GatewayClient("https://api.qa.espacio.app", fetch401)
    );

    await expect(
      repo401.scheduleVisit({
        propertyId: "11111111-1111-4111-8111-111111111111",
        visitDate: "2026-12-20",
        timeSlot: "09:00-10:00",
        visitorName: "Fernando Lincango",
        visitorEmail: "fernando@example.com",
        visitorPhone: "+593991234567",
      })
    ).rejects.toThrow(/Authentication required \(401\)/i);

    const [, init] = fetch401.mock.calls[0] as [string, RequestInit];
    const headers = new Headers(init.headers);
    expect(headers.get("X-Request-Id")).toBeNull();
    expect(headers.get("Idempotency-Key")).toBeTruthy();

    const fetch403 = vi.fn().mockResolvedValue(new Response("", { status: 403 }));
    const repo403 = new HttpVisitSchedulingRepository(
      new GatewayClient("https://api.qa.espacio.app", fetch403)
    );

    await expect(
      repo403.scheduleVisit({
        propertyId: "11111111-1111-4111-8111-111111111111",
        visitDate: "2026-12-20",
        timeSlot: "09:00-10:00",
        visitorName: "Fernando Lincango",
        visitorEmail: "fernando@example.com",
        visitorPhone: "+593991234567",
      })
    ).rejects.toThrow(/Access denied \(403\)/i);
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
