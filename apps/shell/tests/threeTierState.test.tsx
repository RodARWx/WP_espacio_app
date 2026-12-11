import { act } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  QUERY_CACHE_STORAGE_KEY,
  createAppPersister,
  createAppQueryClient,
  setupOfflineSyncBridge,
} from "../src/state/queryClient";
import { useShellStore } from "../src/stores/useShellStore";

describe("3-Tier Frontend State Architecture (GPWP-109)", () => {
  afterEach(() => {
    useShellStore.getState().clearAuthSession();
    useShellStore.getState().resetFilters();
    useShellStore.getState().setSelectedPropertyId(null);
    useShellStore.getState().setOnlineStatus(true);
    useShellStore.getState().setPendingMutationsCount(0);
    vi.restoreAllMocks();
  });

  it("manages Tier 2 global client state via Zustand without useContext", () => {
    act(() => {
      useShellStore.getState().setAuthSession({
        isAuthenticated: true,
        userId: "user-123",
        displayName: "Sebastian Escuntar",
        role: "scrum-master",
      });
      useShellStore.getState().setEnvironmentFilter("qa");
      useShellStore.getState().setSearchQuery("loft");
      useShellStore.getState().setOnlyVerified(true);
      useShellStore.getState().setSelectedPropertyId("prop-42");
    });

    const state = useShellStore.getState();
    expect(state.authSession.isAuthenticated).toBe(true);
    expect(state.authSession.displayName).toBe("Sebastian Escuntar");
    expect(state.filters).toEqual({
      searchQuery: "loft",
      environmentFilter: "qa",
      onlyVerified: true,
    });
    expect(state.selectedPropertyId).toBe("prop-42");
  });

  it("configures Tier 3 TanStack Query with offlineFirst mode and localStorage persister", () => {
    const queryClient = createAppQueryClient();
    const defaults = queryClient.getDefaultOptions();

    expect(defaults.queries?.networkMode).toBe("offlineFirst");
    expect(defaults.mutations?.networkMode).toBe("offlineFirst");
    expect(defaults.queries?.gcTime).toBe(1000 * 60 * 60 * 24);

    const persister = createAppPersister();
    expect(persister).toBeDefined();
    expect(QUERY_CACHE_STORAGE_KEY).toBe("ESPACIO_TANSTACK_QUERY_CACHE");
  });

  it("updates network state on offline/online and calls resumePausedMutations() on reconnect", async () => {
    const queryClient = createAppQueryClient();
    const resumeSpy = vi
      .spyOn(queryClient, "resumePausedMutations")
      .mockResolvedValue(undefined);

    const cleanup = setupOfflineSyncBridge(queryClient);

    act(() => {
      window.dispatchEvent(new Event("offline"));
    });
    expect(useShellStore.getState().network.isOnline).toBe(false);

    await act(async () => {
      window.dispatchEvent(new Event("online"));
    });

    expect(useShellStore.getState().network.isOnline).toBe(true);
    expect(resumeSpy).toHaveBeenCalledTimes(1);
    expect(useShellStore.getState().network.lastSyncedAt).not.toBeNull();

    cleanup();
  });
});
