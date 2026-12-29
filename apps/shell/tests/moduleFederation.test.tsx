import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import CatalogRoutes from "mf_catalog/CatalogRoutes";
import { RemoteErrorBoundary } from "../src/components/RemoteErrorBoundary";
import type { CatalogRepository } from "../src/ports/CatalogRepository";
import { PropertyCatalogView } from "../src/views/PropertyCatalogView";

afterEach(() => {
  cleanup();
  window.sessionStorage.clear();
  vi.restoreAllMocks();
});

describe("Module Federation shell <-> mf_catalog integration (GPWP-159)", () => {
  it("loads live /api/v1/properties in CatalogRoutes with Bearer token and zone filter", async () => {
    const fetchMock = vi.fn<typeof fetch>(async () =>
      new Response(
        JSON.stringify([
          {
            propertyId: "11111111-1111-4111-8111-111111111111",
            title: "Showroom Avenida Amazonas",
            zone: "Quito Norte",
            propertyKind: "SHOWROOM",
            monthlyRentCents: 145000,
            status: "AVAILABLE",
          },
          {
            propertyId: "22222222-2222-4222-8222-222222222222",
            title: "Bodega Sur Eliminada",
            zone: "Quito Sur",
            propertyKind: "WAREHOUSE",
            monthlyRentCents: 90000,
            status: "DELETED",
          },
        ]),
        { status: 200, headers: { "Content-Type": "application/json" } }
      )
    );

    const onSelect = vi.fn();

    render(
      <MemoryRouter>
        <CatalogRoutes
          apiBaseUrl="https://api.qa.espacio.app/"
          accessToken="jwt-remote-token"
          onSelectProperty={onSelect}
          fetchImpl={fetchMock}
        />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText("Showroom Avenida Amazonas")).toBeTruthy();
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("https://api.qa.espacio.app/api/v1/properties");
    const headers = init?.headers as Record<string, string>;
    expect(headers.Authorization).toBe("Bearer jwt-remote-token");

    // Deleted records must be excluded and cents mapped to USD/mo.
    expect(screen.queryByText("Bodega Sur Eliminada")).toBeNull();
    expect(screen.getByText("$1,450/mo")).toBeTruthy();

    // Filter works cleanly.
    fireEvent.change(screen.getByLabelText("Filter remote catalog"), {
      target: { value: "Sur" },
    });
    expect(screen.getByText(/No active properties found/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText("Filter remote catalog"), {
      target: { value: "Amazonas" },
    });
    fireEvent.click(screen.getByRole("link", { name: "Schedule visit" }));
    expect(onSelect).toHaveBeenCalledWith("11111111-1111-4111-8111-111111111111");
  });

  it("loads public catalog endpoint without Authorization when accessToken is null", async () => {
    const fetchMock = vi.fn<typeof fetch>(async () =>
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

    render(
      <MemoryRouter>
        <CatalogRoutes
          apiBaseUrl="https://api.espacio.app"
          accessToken={null}
          fetchImpl={fetchMock}
        />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText("Local Comercial La Carolina 120m2")).toBeTruthy();
    });

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("https://api.espacio.app/api/v1/public/properties");
    const headers = init?.headers as Record<string, string>;
    expect(headers.Authorization).toBeUndefined();
    expect(screen.queryByTestId("mf-catalog-auth-alert")).toBeNull();
  });

  it("displays explicit Keycloak sign-in alert when remote receives HTTP 401", async () => {
    const fetchMock = vi.fn<typeof fetch>(async () =>
      new Response(JSON.stringify({ detail: "Unauthorized" }), {
        status: 401,
        headers: { "Content-Type": "application/json" },
      })
    );

    render(
      <MemoryRouter>
        <CatalogRoutes
          apiBaseUrl="https://api.qa.espacio.app"
          accessToken={null}
          fetchImpl={fetchMock}
        />
      </MemoryRouter>
    );

    await waitFor(() => {
      const alert = screen.getByTestId("mf-catalog-auth-alert");
      expect(alert.textContent).toContain("Sign in to load your authenticated catalog view");
    });
  });

  it("renders graceful PropertyCatalogView fallback on remote failure and recovers on retry", async () => {
    let shouldFailRemote = true;

    function FlakyRemote() {
      if (shouldFailRemote) {
        throw new Error("Failed to fetch remoteEntry.js");
      }
      return (
        <section data-testid="mf-catalog-recovered">
          <p>Remote recovered</p>
        </section>
      );
    }

    const fallbackRepo: CatalogRepository = {
      listProperties: vi.fn().mockResolvedValue({
        items: [
          {
            propertyId: "33333333-3333-4333-8333-333333333333",
            ownerId: "owner-1",
            title: "Local Fallback La Carolina",
            zone: "La Carolina",
            monthlyRent: 1200,
            status: "AVAILABLE",
            updatedAt: "2026-12-16T10:00:00Z",
          },
        ],
        page: 0,
        size: 1,
        totalElements: 1,
      }),
    };

    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });

    vi.spyOn(console, "error").mockImplementation(() => {});

    render(
      <QueryClientProvider client={queryClient}>
        <RemoteErrorBoundary
          remoteName="mf_catalog"
          fallback={<PropertyCatalogView repository={fallbackRepo} />}
        >
          <FlakyRemote />
        </RemoteErrorBoundary>
      </QueryClientProvider>
    );

    expect(screen.getByTestId("remote-error-alert").textContent).toContain(
      "Remote unavailable: mf_catalog"
    );
    expect(screen.getByTestId("remote-fallback-content")).toBeTruthy();

    await waitFor(() => {
      expect(screen.getByTestId("property-catalog-view")).toBeTruthy();
      expect(screen.getByText("Local Fallback La Carolina")).toBeTruthy();
    });

    shouldFailRemote = false;
    fireEvent.click(screen.getByTestId("remote-retry-button"));

    await waitFor(() => {
      expect(screen.getByTestId("mf-catalog-recovered")).toBeTruthy();
    });
  });
});
