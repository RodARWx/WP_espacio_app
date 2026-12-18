import { useCallback } from "react";
import { useQuery } from "@tanstack/react-query";
import type { PropertyPageResponse } from "../models/property";
import type { CatalogRepository } from "../ports/CatalogRepository";
import {
  useSelectedPropertyId,
  useShellFilters,
  useShellStore,
} from "../stores/useShellStore";

/**
 * Combines Tier 3 TanStack Query (server caching/fetching) with Tier 2 Zustand
 * (search filter and selected property UI state) for the live /api/v1/properties catalog.
 */
export function usePropertyCatalog(repository: CatalogRepository) {
  const { searchQuery } = useShellFilters();
  const selectedPropertyId = useSelectedPropertyId();
  const setSearchQuery = useShellStore((s) => s.setSearchQuery);
  const setSelectedPropertyId = useShellStore((s) => s.setSelectedPropertyId);

  const query = useQuery<PropertyPageResponse, Error>({
    queryKey: ["properties", "catalog", searchQuery],
    queryFn: () =>
      repository.listProperties(searchQuery.trim() ? { zone: searchQuery.trim() } : {}),
    networkMode: "offlineFirst",
  });

  const refresh = useCallback(async () => {
    await query.refetch();
  }, [query]);

  return {
    items: query.data?.items ?? [],
    totalElements: query.data?.totalElements ?? 0,
    isLoading: query.isPending,
    isError: query.isError,
    errorMessage: query.error?.message ?? null,
    searchQuery,
    selectedPropertyId,
    setSearchQuery,
    setSelectedPropertyId,
    refresh,
  };
}
