import { useCallback, useEffect, useState } from "react";
import { ESPACIO_THEME_TOKENS, type EspacioThemeTokens } from "@espacio/ui";
import type { WorkspaceViewState } from "../models/workspace";
import type { WorkspaceRepository } from "../ports/WorkspaceRepository";

export interface WorkspaceViewModelResult extends WorkspaceViewState {
  tokens: EspacioThemeTokens;
  reload: () => Promise<void>;
}

/**
 * MVVM ViewModel hook depending strictly on the WorkspaceRepository port (DIP)
 * and consuming Figma design tokens exclusively through @espacio/ui.
 */
export function useWorkspaceViewModel(
  repository: WorkspaceRepository
): WorkspaceViewModelResult {
  const [state, setState] = useState<WorkspaceViewState>({
    status: "loading",
    data: null,
    error: null,
  });

  const loadSummary = useCallback(async () => {
    setState((prev) => ({
      ...prev,
      status: "loading",
      error: null,
    }));

    try {
      const summary = await repository.getSummary();
      setState({
        status: "success",
        data: summary,
        error: null,
      });
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Unable to load workspace summary";
      setState({
        status: "error",
        data: null,
        error: message,
      });
    }
  }, [repository]);

  useEffect(() => {
    void loadSummary();
  }, [loadSummary]);

  return {
    ...state,
    tokens: ESPACIO_THEME_TOKENS,
    reload: loadSummary,
  };
}
