import { create } from "zustand";

export type EnvironmentFilter = "all" | "local" | "qa" | "prod";

export interface AuthSessionState {
  isAuthenticated: boolean;
  userId: string | null;
  displayName: string | null;
  role: string | null;
  accessToken: string | null;
  lastAuthError: string | null;
}

export interface ShellFiltersState {
  searchQuery: string;
  environmentFilter: EnvironmentFilter;
  onlyVerified: boolean;
}

export interface NetworkSyncState {
  isOnline: boolean;
  pendingMutationsCount: number;
  lastSyncedAt: string | null;
}

export interface ShellStoreState {
  authSession: AuthSessionState;
  filters: ShellFiltersState;
  selectedPropertyId: string | null;
  network: NetworkSyncState;
  setAuthSession: (session: Partial<AuthSessionState>) => void;
  setAuthError: (message: string | null) => void;
  clearAuthSession: () => void;
  setSearchQuery: (searchQuery: string) => void;
  setEnvironmentFilter: (environmentFilter: EnvironmentFilter) => void;
  setOnlyVerified: (onlyVerified: boolean) => void;
  resetFilters: () => void;
  setSelectedPropertyId: (propertyId: string | null) => void;
  setOnlineStatus: (isOnline: boolean) => void;
  setPendingMutationsCount: (count: number) => void;
  markSyncedNow: () => void;
}

const initialAuthSession: AuthSessionState = {
  isAuthenticated: false,
  userId: null,
  displayName: null,
  role: null,
  accessToken: null,
  lastAuthError: null,
};

const initialFilters: ShellFiltersState = {
  searchQuery: "",
  environmentFilter: "all",
  onlyVerified: false,
};

function getInitialOnlineStatus(): boolean {
  if (typeof navigator !== "undefined" && typeof navigator.onLine === "boolean") {
    return navigator.onLine;
  }
  return true;
}

/**
 * Tier 2 Global Client State (Zustand).
 * Replaces React useContext to prevent cascading re-renders across microfrontend shell views.
 */
export const useShellStore = create<ShellStoreState>((set) => ({
  authSession: initialAuthSession,
  filters: initialFilters,
  selectedPropertyId: null,
  network: {
    isOnline: getInitialOnlineStatus(),
    pendingMutationsCount: 0,
    lastSyncedAt: null,
  },
  setAuthSession: (session) =>
    set((state) => ({
      authSession: {
        ...state.authSession,
        ...session,
        ...(session.isAuthenticated ? { lastAuthError: null } : {}),
      },
    })),
  setAuthError: (lastAuthError) =>
    set((state) => ({
      authSession: { ...state.authSession, lastAuthError },
    })),
  clearAuthSession: () => set({ authSession: initialAuthSession }),
  setSearchQuery: (searchQuery) =>
    set((state) => ({
      filters: { ...state.filters, searchQuery },
    })),
  setEnvironmentFilter: (environmentFilter) =>
    set((state) => ({
      filters: { ...state.filters, environmentFilter },
    })),
  setOnlyVerified: (onlyVerified) =>
    set((state) => ({
      filters: { ...state.filters, onlyVerified },
    })),
  resetFilters: () => set({ filters: initialFilters }),
  setSelectedPropertyId: (selectedPropertyId) => set({ selectedPropertyId }),
  setOnlineStatus: (isOnline) =>
    set((state) =>
      state.network.isOnline === isOnline
        ? state
        : { network: { ...state.network, isOnline } }
    ),
  setPendingMutationsCount: (pendingMutationsCount) =>
    set((state) =>
      state.network.pendingMutationsCount === pendingMutationsCount
        ? state
        : { network: { ...state.network, pendingMutationsCount } }
    ),
  markSyncedNow: () =>
    set((state) => ({
      network: { ...state.network, lastSyncedAt: new Date().toISOString() },
    })),
}));

export const useAuthSession = () => useShellStore((s) => s.authSession);
export const useShellFilters = () => useShellStore((s) => s.filters);
export const useSelectedPropertyId = () => useShellStore((s) => s.selectedPropertyId);
export const useNetworkSyncState = () => useShellStore((s) => s.network);
