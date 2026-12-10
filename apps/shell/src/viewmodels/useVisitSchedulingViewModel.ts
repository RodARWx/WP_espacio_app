import { useCallback, useMemo, useState } from "react";
import { onlineManager, useMutation, useQueryClient } from "@tanstack/react-query";
import { ESPACIO_THEME_TOKENS, type EspacioThemeTokens } from "@espacio/ui";
import type { VisitSchedulingInput } from "../schemas/visitScheduling.schema";
import type {
  VisitSchedulingRepository,
  VisitSchedulingRequest,
  VisitSchedulingResult,
} from "../ports/VisitSchedulingRepository";
import { useNetworkSyncState } from "../stores/useShellStore";

/**
 * UI state for the visit scheduling flow.
 * - `idle`: no submission in progress.
 * - `submitting`: request is being sent.
 * - `queued`: mutation paused while offline and queued for automatic sync.
 * - `success`: request completed successfully.
 * - `error`: request failed.
 */
export type VisitSchedulingStatus =
  | "idle"
  | "submitting"
  | "queued"
  | "success"
  | "error";

/**
 * Public contract exposed by {@link useVisitSchedulingViewModel}.
 * The view consumes this contract and does not depend on repository details.
 */
export interface VisitSchedulingViewModel {
  /** Shared design tokens used by the view for consistent styling. */
  tokens: EspacioThemeTokens;
  /** Current submission status. */
  status: VisitSchedulingStatus;
  /** Whether the browser is currently online. */
  isOnline: boolean;
  /** True when the current mutation is paused offline awaiting reconnection. */
  isQueuedOffline: boolean;
  /** Last successful scheduling result, if any. */
  result: VisitSchedulingResult | null;
  /** User-facing error message when submission fails. */
  error: string | null;
  /**
   * Submits a validated visit scheduling payload through the offline-first
   * TanStack Query mutation and repository port.
   *
   * @param input - Validated form values.
   */
  submit: (input: VisitSchedulingInput) => Promise<void>;
  /** Resets status/result/error to the initial idle state. */
  reset: () => void;
}

function generateIdempotencyKey(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `visit-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

/**
 * MVVM ViewModel hook for the Visit Scheduling form (`FE-17` Phase B, `GPWP-118`).
 *
 * Connects form submission to TanStack Query `useMutation` with
 * `networkMode: "offlineFirst"`, `localStorage` persistence via `AppStateProvider`,
 * automatic `["visits"]` cache invalidation, and offline queueing.
 *
 * @param repository - Visit scheduling repository implementation (HTTP or mock).
 * @returns ViewModel state and actions consumed by {@link VisitSchedulingView}.
 */
export function useVisitSchedulingViewModel(
  repository: VisitSchedulingRepository
): VisitSchedulingViewModel {
  const queryClient = useQueryClient();
  const { isOnline } = useNetworkSyncState();
  const [queuedOffline, setQueuedOffline] = useState(false);

  const mutation = useMutation<VisitSchedulingResult, Error, VisitSchedulingRequest>({
    mutationKey: ["visits", "schedule"],
    networkMode: "offlineFirst",
    mutationFn: (request) => repository.scheduleVisit(request),
    onSuccess: async () => {
      setQueuedOffline(false);
      await queryClient.invalidateQueries({ queryKey: ["visits"] });
    },
    onError: () => {
      setQueuedOffline(false);
    },
  });

  const isPausedOffline = mutation.isPaused || queuedOffline;

  const status: VisitSchedulingStatus = useMemo(() => {
    if (isPausedOffline) {
      return "queued";
    }
    if (mutation.isPending) {
      return "submitting";
    }
    if (mutation.isSuccess) {
      return "success";
    }
    if (mutation.isError) {
      return "error";
    }
    return "idle";
  }, [isPausedOffline, mutation.isError, mutation.isPending, mutation.isSuccess]);

  /**
   * Handles form submission.
   * When offline, queues the mutation in TanStack Query (`offlineFirst`) without
   * blocking the UI; when online, awaits completion and surfaces errors.
   */
  const submit = useCallback(
    async (input: VisitSchedulingInput) => {
      const payload: VisitSchedulingRequest = {
        ...input,
        idempotencyKey: generateIdempotencyKey(),
      };

      if (!onlineManager.isOnline()) {
        setQueuedOffline(true);
        mutation.mutate(payload);
        return;
      }

      setQueuedOffline(false);
      try {
        await mutation.mutateAsync(payload);
      } catch {
        // Error state is captured by TanStack Query `mutation.error`.
      }
    },
    [mutation]
  );

  /** Clears the ViewModel state after a successful/failed attempt. */
  const reset = useCallback(() => {
    setQueuedOffline(false);
    mutation.reset();
  }, [mutation]);

  return useMemo(
    () => ({
      tokens: ESPACIO_THEME_TOKENS,
      status,
      isOnline,
      isQueuedOffline: isPausedOffline,
      result: mutation.data ?? null,
      error: mutation.error?.message ?? null,
      submit,
      reset,
    }),
    [status, isOnline, isPausedOffline, mutation.data, mutation.error, submit, reset]
  );
}
