import type {
  VisitSchedulingRepository,
  VisitSchedulingRequest,
  VisitSchedulingResult,
} from "../ports/VisitSchedulingRepository";

/**
 * Temporary in-memory mock adapter for FE-17 Phase A (GPWP-118).
 *
 * It simulates the expected `POST /api/v1/visits` contract so the UI and
 * unit tests can run before BE-21/FE-16 integration.
 *
 * Phase B replacement:
 * - Replace with an HTTP adapter that calls the API Gateway endpoint.
 * - Preserve this port contract to keep the ViewModel unchanged (DIP).
 */
export class MockVisitSchedulingRepository implements VisitSchedulingRepository {
  /**
   * Simulates visit scheduling and returns a deterministic-shaped response.
   *
   * @param request - Validated visit scheduling request payload.
   * @returns A mock visit result with pending confirmation status and a
   *          simulated 10-minute lock expiration timestamp.
   */
  async scheduleVisit(request: VisitSchedulingRequest): Promise<VisitSchedulingResult> {
    const now = new Date();
    const lockExpiresAt = new Date(now.getTime() + 10 * 60 * 1000).toISOString();

    return {
      visitId: `visit-${now.getTime()}`,
      propertyId: request.propertyId,
      visitDate: request.visitDate,
      timeSlot: request.timeSlot,
      status: "PENDING_CONFIRMATION",
      lockExpiresAt,
      createdAt: now.toISOString(),
    };
  }
}
