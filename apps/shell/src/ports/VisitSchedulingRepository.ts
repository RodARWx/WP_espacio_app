import type { VisitSchedulingInput } from "../schemas/visitScheduling.schema";

/**
 * Business status returned by the visit scheduling API.
 * A pending confirmation indicates the slot lock/request was accepted.
 */
export type VisitSchedulingStatus = "PENDING_CONFIRMATION" | "CONFIRMED";

/**
 * Input DTO sent to the visit scheduling repository.
 * Extends the validated form input with an optional idempotency key used to
 * safely retry offline/duplicate submissions.
 */
export interface VisitSchedulingRequest extends VisitSchedulingInput {
  /**
   * Optional client-generated idempotency key.
   * Phase B (offline-first sync) can provide this key so the backend can
   * de-duplicate retries of the same mutation.
   */
  idempotencyKey?: string;
}

/**
 * Output DTO returned after a visit scheduling request is accepted.
 */
export interface VisitSchedulingResult {
  /** Unique visit identifier created by the backend (or mock). */
  visitId: string;
  /** Existing property identifier associated with the visit. */
  propertyId: string;
  /** Scheduled visit date (YYYY-MM-DD). */
  visitDate: string;
  /** Scheduled time slot. */
  timeSlot: string;
  /** Current visit status returned by the API. */
  status: VisitSchedulingStatus;
  /** Optional ISO timestamp when the temporary Redis slot lock expires. */
  lockExpiresAt?: string;
  /** ISO timestamp when the visit record/request was created. */
  createdAt: string;
}

/**
 * Repository port for Visit Scheduling (DIP/ISP).
 *
 * The ViewModel depends on this abstraction instead of a concrete HTTP/mock
 * implementation. The real adapter (Phase B / backend integration) is expected
 * to call `POST /api/v1/visits` through the API Gateway.
 */
export interface VisitSchedulingRepository {
  /**
   * Schedules a visit for an existing property.
   *
   * @param request - Validated visit scheduling payload.
   * @returns The created/scheduled visit result.
   * @throws Error when the request fails or the API returns an error response.
   */
  scheduleVisit(request: VisitSchedulingRequest): Promise<VisitSchedulingResult>;
}
