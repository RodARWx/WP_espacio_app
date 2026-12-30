import { QueryClient, onlineManager } from "@tanstack/react-query";
import { createSyncStoragePersister } from "@tanstack/query-sync-storage-persister";
import { GatewayHttpError } from "../adapters/GatewayClient";
import { useShellStore } from "../stores/useShellStore";

export const QUERY_CACHE_STORAGE_KEY = "ESPACIO_TANSTACK_QUERY_CACHE";
const ONE_DAY_MS = 1000 * 60 * 60 * 24;
const FIVE_MINUTES_MS = 1000 * 60 * 5;

/**
 * Creates a configured TanStack QueryClient for Tier 3 async server state
 * with offline-first network mode and 24-hour cache retention for persistence.
 */
export function createAppQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        networkMode: "offlineFirst",
        gcTime: ONE_DAY_MS,
        staleTime: FIVE_MINUTES_MS,
        retry: 2,
        refetchOnWindowFocus: false,
      },
      mutations: {
        networkMode: "offlineFirst",
        retry: (failureCount, error) => {
          if (error instanceof GatewayHttpError && error.status >= 400 && error.status < 500) {
            return false;
          }
          return failureCount < 3;
        },
      },
    },
  });
}

/**
 * Creates a synchronous localStorage persister for TanStack Query cache
 * and paused offline mutations.
 */
export function createAppPersister() {
  const storage =
    typeof window !== "undefined" && window.localStorage ? window.localStorage : undefined;

  return createSyncStoragePersister({
    storage,
    key: QUERY_CACHE_STORAGE_KEY,
  });
}

function countPausedMutations(queryClient: QueryClient): number {
  return queryClient
    .getMutationCache()
    .getAll()
    .filter((mutation) => mutation.state.isPaused || mutation.state.status === "pending").length;
}

/**
 * Bridges browser online/offline events with TanStack Query's onlineManager,
 * Zustand network sync state, and automatic resumePausedMutations() on reconnect.
 */
export function setupOfflineSyncBridge(queryClient: QueryClient): () => void {
  const syncPendingCount = () => {
    useShellStore.getState().setPendingMutationsCount(countPausedMutations(queryClient));
  };

  const handleOnline = async () => {
    onlineManager.setOnline(true);
    useShellStore.getState().setOnlineStatus(true);
    await queryClient.resumePausedMutations();
    syncPendingCount();
    useShellStore.getState().markSyncedNow();
  };

  const handleOffline = () => {
    onlineManager.setOnline(false);
    useShellStore.getState().setOnlineStatus(false);
  };

  syncPendingCount();

  const unsubscribeMutationCache = queryClient.getMutationCache().subscribe((event) => {
    if (event.type === "added" || event.type === "removed" || event.type === "updated") {
      syncPendingCount();
    }
  });

  if (typeof window !== "undefined") {
    const initialOnline = typeof navigator !== "undefined" ? navigator.onLine : true;
    onlineManager.setOnline(initialOnline);
    useShellStore.getState().setOnlineStatus(initialOnline);

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
  }

  return () => {
    unsubscribeMutationCache();
    if (typeof window !== "undefined") {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    }
  };
}
