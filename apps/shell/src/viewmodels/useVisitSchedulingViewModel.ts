import { useCallback, useMemo, useState } from "react";
import { ESPACIO_THEME_TOKENS, type EspacioThemeTokens } from "@espacio/ui";
import type { VisitSchedulingInput } from "../schemas/visitScheduling.schema";
import type {
  VisitSchedulingRepository,
  VisitSchedulingResult,
} from "../ports/VisitSchedulingRepository";

/**
 * UI state for the visit scheduling flow.
 * - `idle`: no submission in progress.
 * - `submitting`: request is being sent.
 * - `success`: request completed successfully.
 * - `error`: request failed.
 */
export type VisitSchedulingStatus = "idle" | "submitting" | "success" | "error";

/**
 * Public contract exposed by {@link useVisitSchedulingViewModel}.
 * The view consumes this contract and does not depend on repository details.
 */
export interface VisitSchedulingViewModel {
  /** Shared design tokens used by the view for consistent styling. */
  tokens: EspacioThemeTokens;
  /** Current submission status. */
  status: VisitSchedulingStatus;
  /** Last successful scheduling result, if any. */
  result: VisitSchedulingResult | null;
  /** User-facing error message when submission fails. */
  error: string | null;
  /**
   * Submits a validated visit scheduling payload through the repository port.
   *
   * @param input - Validated form values.
   */
  submit: (input: VisitSchedulingInput) => Promise<void>;
  /** Resets status/result/error to the initial idle state. */
  reset: () => void;
}

/**
 * MVVM ViewModel hook for the Visit Scheduling form (FE-17 Phase A, GPWP-118).
 *
 * Responsibilities:
 * - Hold local UI state (status/result/error).
 * - Delegate the scheduling operation to the injected repository port.
 * - Expose a stable API for the view.
 *
 * @param repository - Visit scheduling repository implementation (mock/HTTP).
 * @returns ViewModel state and actions consumed by {@link VisitSchedulingView}.
 */
export function useVisitSchedulingViewModel(
  repository: VisitSchedulingRepository
): VisitSchedulingViewModel {
  const [status, setStatus] = useState<VisitSchedulingStatus>("idle");
  const [result, setResult] = useState<VisitSchedulingResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  /**
   * Handles form submission.
   * Sets loading/error states and stores the successful response.
   */
  const submit = useCallback(
    async (input: VisitSchedulingInput) => {
      setStatus("submitting");
      setError(null);

      try {
        const response = await repository.scheduleVisit(input);
        setResult(response);
        setStatus("success");
      } catch (err) {
        const message = err instanceof Error ? err.message : "Unable to schedule visit";
        setError(message);
        setStatus("error");
      }
    },
    [repository]
  );

  /** Clears the ViewModel state after a successful/failed attempt. */
  const reset = useCallback(() => {
    setStatus("idle");
    setResult(null);
    setError(null);
  }, []);

  return useMemo(
    () => ({ tokens: ESPACIO_THEME_TOKENS, status, result, error, submit, reset }),
    [status, result, error, submit, reset]
  );
}
