import { useEffect, useState, type ReactNode } from "react";
import { PersistQueryClientProvider } from "@tanstack/react-query-persist-client";
import {
  createAppPersister,
  createAppQueryClient,
  setupOfflineSyncBridge,
} from "./queryClient";

interface AppStateProviderProps {
  children: ReactNode;
}

/**
 * Root Tier-3 state provider combining TanStack Query with localStorage persistence
 * and automatic resumePausedMutations() upon network reconnection.
 */
export function AppStateProvider({ children }: AppStateProviderProps) {
  const [queryClient] = useState(() => createAppQueryClient());
  const [persister] = useState(() => createAppPersister());

  useEffect(() => {
    return setupOfflineSyncBridge(queryClient);
  }, [queryClient]);

  return (
    <PersistQueryClientProvider
      client={queryClient}
      persistOptions={{ persister }}
      onSuccess={() => {
        void queryClient.resumePausedMutations();
      }}
    >
      {children}
    </PersistQueryClientProvider>
  );
}
