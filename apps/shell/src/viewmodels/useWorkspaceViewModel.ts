import { useCallback } from "react";
import { useQuery } from "@tanstack/react-query";
import { ESPACIO_THEME_TOKENS, type EspacioThemeTokens } from "@espacio/ui";
import type { WorkspaceSummary, WorkspaceViewState } from "../models/workspace";
import type { WorkspaceRepository } from "../ports/WorkspaceRepository";

export interface WorkspaceViewModelResult extends WorkspaceViewState {
  tokens: EspacioThemeTokens;
  reload: () => Promise<void>;
}

/**
 * MVVM ViewModel hook depending strictly on the WorkspaceRepository port (DIP)
 * and backed by TanStack Query (Tier 3 offline-first server state).
 */
export function useWorkspaceViewModel(
  repository: WorkspaceRepository
): WorkspaceViewModelResult {
  const { data, error, isPending, isError, refetch } = useQuery<WorkspaceSummary, Error>({
    queryKey: ["workspace", "summary"],
    queryFn: () => repository.getSummary(),
    networkMode: "offlineFirst",
  });

  const reload = useCallback(async () => {
    await refetch();
  }, [refetch]);

  const status: WorkspaceViewState["status"] = isPending
    ? "loading"
    : isError
      ? "error"
      : "success";

  return {
    status,
    data: data ?? null,
    error: isError ? (error?.message ?? "Unable to load workspace summary") : null,
    tokens: ESPACIO_THEME_TOKENS,
    reload,
  };
}
