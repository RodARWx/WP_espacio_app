import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { CatalogRepository } from "../src/ports/CatalogRepository";
import type { VisitSchedulingRepository } from "../src/ports/VisitSchedulingRepository";
import { useShellStore } from "../src/stores/useShellStore";

const mockRemoteState = {
  shouldThrow: false,
};

vi.mock("mf_catalog/CatalogRoutes", () => ({
  default: function MockCatalogRemote() {
    if (mockRemoteState.shouldThrow) {
      throw new Error("Remote entry failed to load");
    }
    return (
      <section data-testid="mf-catalog-remote">
        <h2>Available Commercial Spaces</h2>
      </section>
    );
  },
}));

import { App } from "../src/App";

function createRepos() {
  const catalogRepository: CatalogRepository = {
    listProperties: vi.fn().mockResolvedValue({
      items: [
        {
          propertyId: "11111111-1111-4111-8111-111111111111",
          ownerId: "landlord-demo-01",
          title: "Local Comercial La Carolina 120m2",
          zone: "La Carolina, Quito",
          monthlyRent: 1450,
          status: "AVAILABLE",
          updatedAt: "2026-12-14T12:00:00Z",
        },
      ],
      page: 0,
      size: 20,
      totalElements: 1,
    }),
  };

  const visitSchedulingRepository: VisitSchedulingRepository = {
    scheduleVisit: vi.fn(),
  };

  return { catalogRepository, visitSchedulingRepository };
}

function renderAppAt(route: string) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  const repos = createRepos();

  return {
    repos,
    ...render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={[route]}>
          <App
            catalogRepository={repos.catalogRepository}
            visitSchedulingRepository={repos.visitSchedulingRepository}
          />
        </MemoryRouter>
      </QueryClientProvider>
    ),
  };
}

describe("Shell clean routing (GPWP-156 / GPWP-188)", () => {
  afterEach(() => {
    mockRemoteState.shouldThrow = false;
    cleanup();
    useShellStore.getState().clearAuthSession();
    useShellStore.getState().resetFilters();
    useShellStore.getState().setSelectedPropertyId(null);
    vi.restoreAllMocks();
  });

  it("renders a clean catalog entry without prototype tabs, technical subtitles, or auth error banners", async () => {
    renderAppAt("/catalog");

    await waitFor(() => {
      expect(screen.getByTestId("mf-catalog-remote")).toBeTruthy();
    });

    expect(screen.getByRole("link", { name: "Catalog" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Schedule Visit" })).toBeTruthy();
    expect(screen.queryByRole("link", { name: "Space-Fit" })).toBeNull();
    expect(screen.queryByRole("link", { name: "Workspace" })).toBeNull();
    expect(screen.queryByText(/Vite Module Federation Host/i)).toBeNull();
    expect(screen.queryByTestId("auth-session-error")).toBeNull();
    expect(screen.queryByRole("heading", { name: "Schedule Visit" })).toBeNull();
    expect(screen.queryByText("Space-Fit Evaluator (INV-02)")).toBeNull();
    expect(screen.queryByTestId("workspace-overview")).toBeNull();
  });

  it("renders only VisitSchedulingView on /visits and preselects property from ?propertyCode", async () => {
    renderAppAt("/visits?propertyCode=ESP-11111111");

    expect(screen.getByRole("heading", { name: "Schedule Visit" })).toBeTruthy();
    expect(screen.queryByText("Schedule Verified Visit (INV-03)")).toBeNull();
    expect(screen.queryByText("Space-Fit Evaluator (INV-02)")).toBeNull();
    expect(screen.queryByTestId("property-catalog-view")).toBeNull();

    await waitFor(() => {
      const select = screen.getByLabelText("Property") as HTMLSelectElement;
      expect(select.value).toBe("11111111-1111-4111-8111-111111111111");
    });
  });

  it("redirects legacy prototype routes back to clean /catalog entry", async () => {
    renderAppAt("/space-fit");

    await waitFor(() => {
      expect(screen.getByTestId("mf-catalog-remote")).toBeTruthy();
    });
    expect(screen.queryByText("Space-Fit Evaluator (INV-02)")).toBeNull();
    expect(screen.queryByTestId("workspace-overview")).toBeNull();
  });
});
