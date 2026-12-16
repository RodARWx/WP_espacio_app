import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { CatalogRepository } from "../src/ports/CatalogRepository";
import type { VisitSchedulingRepository } from "../src/ports/VisitSchedulingRepository";
import type { WorkspaceRepository } from "../src/ports/WorkspaceRepository";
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
        <h2>Catalog &amp; Space-Fit Remote (mf_catalog)</h2>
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

  const workspaceRepository: WorkspaceRepository = {
    getSummary: vi.fn().mockResolvedValue({
      environment: "qa",
      activeListings: 2,
      verifiedSpaces: 2,
      gatewayHealthy: true,
    }),
  };

  return { catalogRepository, visitSchedulingRepository, workspaceRepository };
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
            workspaceRepository={repos.workspaceRepository}
          />
        </MemoryRouter>
      </QueryClientProvider>
    ),
  };
}

describe("Shell clean routing (GPWP-156)", () => {
  afterEach(() => {
    mockRemoteState.shouldThrow = false;
    cleanup();
    useShellStore.getState().clearAuthSession();
    useShellStore.getState().resetFilters();
    useShellStore.getState().setSelectedPropertyId(null);
    vi.restoreAllMocks();
  });

  it("renders only the catalog route on /catalog without stacked visit or workspace views", async () => {
    renderAppAt("/catalog");

    await waitFor(() => {
      expect(screen.getByTestId("mf-catalog-remote")).toBeTruthy();
    });

    expect(screen.queryByRole("heading", { name: "Schedule Visit" })).toBeNull();
    expect(screen.queryByText("Schedule Verified Visit (INV-03)")).toBeNull();
    expect(screen.queryByText("Space-Fit Evaluator (INV-02)")).toBeNull();
    expect(screen.queryByTestId("workspace-overview")).toBeNull();
  });

  it("renders only VisitSchedulingView on /visits without legacy duplicate forms or stacked catalog", async () => {
    renderAppAt("/visits");

    expect(screen.getByRole("heading", { name: "Schedule Visit" })).toBeTruthy();
    expect(screen.queryByText("Schedule Verified Visit (INV-03)")).toBeNull();
    expect(screen.queryByText("Space-Fit Evaluator (INV-02)")).toBeNull();
    expect(screen.queryByTestId("property-catalog-view")).toBeNull();
    expect(screen.queryByTestId("workspace-overview")).toBeNull();

    await waitFor(() => {
      expect(screen.getByText(/Local Comercial La Carolina 120m2/)).toBeTruthy();
    });
  });

  it("renders only Space-Fit Evaluator on /space-fit without legacy visit booking", () => {
    renderAppAt("/space-fit");

    expect(screen.getByText("Space-Fit Evaluator (INV-02)")).toBeTruthy();
    expect(screen.queryByText("Schedule Verified Visit (INV-03)")).toBeNull();
    expect(screen.queryByRole("heading", { name: "Schedule Visit" })).toBeNull();
    expect(screen.queryByTestId("workspace-overview")).toBeNull();
  });

  it("renders WorkspaceOverviewView only on /workspace", async () => {
    renderAppAt("/workspace");

    await waitFor(() => {
      expect(screen.getByTestId("workspace-overview")).toBeTruthy();
    });

    expect(screen.queryByRole("heading", { name: "Schedule Visit" })).toBeNull();
    expect(screen.queryByText("Space-Fit Evaluator (INV-02)")).toBeNull();
  });
});
