import { QueryClient, QueryClientProvider, onlineManager } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { GatewayClient } from "../src/adapters/GatewayClient";
import {
  HttpVisitSchedulingRepository,
  mapToScheduleVisitRequest,
  toVisitSlotInstants,
} from "../src/adapters/HttpVisitSchedulingRepository";
import type { VisitSchedulingRepository } from "../src/ports/VisitSchedulingRepository";
import {
  createAppQueryClient,
  setupOfflineSyncBridge,
} from "../src/state/queryClient";
import { useShellStore } from "../src/stores/useShellStore";
import { VisitSchedulingView } from "../src/views/VisitSchedulingView";

/**
 * Builds a future YYYY-MM-DD date string for deterministic form tests.
 *
 * @param daysAhead - Days to add to today's date.
 * @returns Future ISO calendar date string.
 */
function futureDate(daysAhead = 2): string {
  const date = new Date();
  date.setDate(date.getDate() + daysAhead);
  return date.toISOString().slice(0, 10);
}

afterEach(() => {
  cleanup();
  onlineManager.setOnline(true);
  useShellStore.getState().clearAuthSession();
  useShellStore.getState().setOnlineStatus(true);
  useShellStore.getState().setPendingMutationsCount(0);
});

describe("VisitScheduling contract mapping (GPWP-118 Phase B)", () => {
  it("converts visitDate and timeSlot into ISO-8601 slotStartAt and slotEndAt instants", () => {
    const { slotStartAt, slotEndAt } = toVisitSlotInstants("2026-12-15", "14:00-15:00");

    expect(slotStartAt).toBe("2026-12-15T14:00:00.000Z");
    expect(slotEndAt).toBe("2026-12-15T15:00:00.000Z");
  });

  it("maps form input into ScheduleVisitRequest and consolidates contact info into notes", () => {
    const payload = mapToScheduleVisitRequest(
      {
        propertyId: "550e8400-e29b-41d4-a716-446655440000",
        visitDate: "2026-12-15",
        timeSlot: "09:00-10:00",
        visitorName: "Ioshua Rosero",
        visitorEmail: "ioshua@example.com",
        visitorPhone: "+593991234567",
        notes: "Bring floor plan",
      },
      "tenant-42"
    );

    expect(payload).toEqual({
      propertyId: "550e8400-e29b-41d4-a716-446655440000",
      tenantId: "tenant-42",
      visitorName: "Ioshua Rosero",
      slotStartAt: "2026-12-15T09:00:00.000Z",
      slotEndAt: "2026-12-15T10:00:00.000Z",
      notes: "Bring floor plan\nContact: ioshua@example.com | +593991234567",
    });
  });
});

describe("HttpVisitSchedulingRepository", () => {
  it("posts ScheduleVisitRequest to /api/v1/visits and maps 201 Created", async () => {
    useShellStore.getState().setAuthSession({
      isAuthenticated: true,
      userId: "user-123",
      accessToken: "jwt-token-abc",
    });

    const fetchMock = vi.fn<typeof fetch>(async () =>
      new Response(
        JSON.stringify({
          visitId: "visit-999",
          status: "PENDING_CONFIRMATION",
          audit: { createdAt: "2026-12-10T10:00:00.000Z" },
        }),
        { status: 201, headers: { "Content-Type": "application/json" } }
      )
    );

    const repo = new HttpVisitSchedulingRepository(
      new GatewayClient("https://api.qa.espacio.app", fetchMock)
    );

    const result = await repo.scheduleVisit({
      propertyId: "550e8400-e29b-41d4-a716-446655440000",
      visitDate: "2026-12-20",
      timeSlot: "10:00-11:00",
      visitorName: "Ioshua Rosero",
      visitorEmail: "ioshua@example.com",
      visitorPhone: "+593991234567",
      notes: "Morning visit",
      idempotencyKey: "idem-key-1",
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("https://api.qa.espacio.app/api/v1/visits");
    expect(init?.method).toBe("POST");

    const headers = new Headers(init?.headers);
    expect(headers.get("Authorization")).toBe("Bearer jwt-token-abc");
    expect(headers.get("Idempotency-Key")).toBe("idem-key-1");
    expect(headers.get("X-User-Id")).toBe("user-123");

    expect(result).toEqual({
      visitId: "visit-999",
      propertyId: "550e8400-e29b-41d4-a716-446655440000",
      visitDate: "2026-12-20",
      timeSlot: "10:00-11:00",
      status: "PENDING_CONFIRMATION",
      lockExpiresAt: undefined,
      createdAt: "2026-12-10T10:00:00.000Z",
    });
  });

  it("maps 409 Conflict to a 10-minute Redis lock message", async () => {
    const fetchMock = vi.fn<typeof fetch>(async () =>
      new Response(
        JSON.stringify({
          title: "Slot Conflict",
          status: 409,
          detail: "Slot already locked",
        }),
        { status: 409, headers: { "Content-Type": "application/json" } }
      )
    );

    const repo = new HttpVisitSchedulingRepository(
      new GatewayClient("https://api.qa.espacio.app", fetchMock)
    );

    await expect(
      repo.scheduleVisit({
        propertyId: "550e8400-e29b-41d4-a716-446655440000",
        visitDate: "2026-12-20",
        timeSlot: "10:00-11:00",
        visitorName: "Ioshua Rosero",
        visitorEmail: "ioshua@example.com",
        visitorPhone: "+593991234567",
      })
    ).rejects.toThrow(/10-minute Redis lock/i);
  });

  it("maps 404/410 and 422 HTTP errors to clear domain messages", async () => {
    const fetch410 = vi.fn<typeof fetch>(async () =>
      new Response(JSON.stringify({ status: 410, detail: "Deleted" }), {
        status: 410,
        headers: { "Content-Type": "application/json" },
      })
    );
    const repo410 = new HttpVisitSchedulingRepository(
      new GatewayClient("https://api.qa.espacio.app", fetch410)
    );

    await expect(
      repo410.scheduleVisit({
        propertyId: "prop-1",
        visitDate: "2026-12-20",
        timeSlot: "10:00-11:00",
        visitorName: "Ioshua Rosero",
        visitorEmail: "ioshua@example.com",
        visitorPhone: "+593991234567",
      })
    ).rejects.toThrow(/does not exist or is no longer available/i);

    const fetch422 = vi.fn<typeof fetch>(async () =>
      new Response(
        JSON.stringify({ status: 422, detail: "Slot cannot be in the past" }),
        { status: 422, headers: { "Content-Type": "application/json" } }
      )
    );
    const repo422 = new HttpVisitSchedulingRepository(
      new GatewayClient("https://api.qa.espacio.app", fetch422)
    );

    await expect(
      repo422.scheduleVisit({
        propertyId: "prop-1",
        visitDate: "2026-12-20",
        timeSlot: "10:00-11:00",
        visitorName: "Ioshua Rosero",
        visitorEmail: "ioshua@example.com",
        visitorPhone: "+593991234567",
      })
    ).rejects.toThrow("Slot cannot be in the past");
  });
});

describe("TanStack Query offlineFirst visit scheduling sync", () => {
  it("pauses mutation when offline and resumes automatically on online event", async () => {
    const queryClient = createAppQueryClient();
    const cleanupBridge = setupOfflineSyncBridge(queryClient);

    let attempt = 0;
    const repo: VisitSchedulingRepository = {
      scheduleVisit: vi.fn(async (req) => {
        attempt += 1;
        if (attempt === 1) {
          throw new TypeError("Failed to fetch");
        }
        return {
          visitId: "visit-synced-1",
          propertyId: req.propertyId,
          visitDate: req.visitDate,
          timeSlot: req.timeSlot,
          status: "PENDING_CONFIRMATION" as const,
          createdAt: "2026-12-20T10:00:00.000Z",
        };
      }),
    };

    try {
      render(
        <QueryClientProvider client={queryClient}>
          <VisitSchedulingView repository={repo} />
        </QueryClientProvider>
      );

      act(() => {
        window.dispatchEvent(new Event("offline"));
      });

      fireEvent.change(screen.getByLabelText("Property"), {
        target: { value: "00000000-0000-4000-8000-000000000001" },
      });
      fireEvent.change(screen.getByLabelText("Visit date"), {
        target: { value: futureDate(3) },
      });
      fireEvent.change(screen.getByLabelText("Time slot"), {
        target: { value: "11:00-12:00" },
      });
      fireEvent.change(screen.getByLabelText("Full name"), {
        target: { value: "Ioshua Rosero" },
      });
      fireEvent.change(screen.getByLabelText("Email"), {
        target: { value: "ioshua@example.com" },
      });
      fireEvent.change(screen.getByLabelText("Phone"), {
        target: { value: "+593991234567" },
      });

      fireEvent.click(screen.getByRole("button", { name: "Schedule visit" }));

      await waitFor(() => {
        expect(screen.getByTestId("visit-scheduling-queued").textContent).toContain(
          "Queued offline"
        );
      });
      expect(repo.scheduleVisit).toHaveBeenCalledTimes(1);

      await act(async () => {
        window.dispatchEvent(new Event("online"));
      });

      await waitFor(() => {
        expect(repo.scheduleVisit).toHaveBeenCalledTimes(2);
        expect(screen.getByTestId("visit-scheduling-success").textContent).toContain(
          "visit-synced-1"
        );
      });
    } finally {
      cleanupBridge();
    }
  });

  it("displays 409 Redis lock conflict banner in UI, preserves inputs, and succeeds on slot retry (GPWP-161)", async () => {
    const queryClient = new QueryClient({
      defaultOptions: {
        queries: { retry: false },
        mutations: { networkMode: "offlineFirst", retry: false },
      },
    });

    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            title: "TimeSlot Already Locked or Booked (INV-03)",
            status: 409,
            detail: "Slot 11:00-12:00 already locked",
            errorCode: "INV_03_SLOT_LOCKED",
          }),
          { status: 409, headers: { "Content-Type": "application/json" } }
        )
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            visitId: "visit-retry-2",
            status: "PENDING_PAYMENT",
            audit: { createdAt: "2026-12-20T14:00:00.000Z" },
          }),
          { status: 201, headers: { "Content-Type": "application/json" } }
        )
      );

    const repo = new HttpVisitSchedulingRepository(
      new GatewayClient("https://api.qa.espacio.app", fetchMock)
    );

    render(
      <QueryClientProvider client={queryClient}>
        <VisitSchedulingView repository={repo} />
      </QueryClientProvider>
    );

    fireEvent.change(screen.getByLabelText("Property"), {
      target: { value: "00000000-0000-4000-8000-000000000001" },
    });
    fireEvent.change(screen.getByLabelText("Visit date"), {
      target: { value: futureDate(3) },
    });
    fireEvent.change(screen.getByLabelText("Time slot"), {
      target: { value: "11:00-12:00" },
    });
    fireEvent.change(screen.getByLabelText("Full name"), {
      target: { value: "Santiago Lincango" },
    });
    fireEvent.change(screen.getByLabelText("Email"), {
      target: { value: "santiago@example.com" },
    });
    fireEvent.change(screen.getByLabelText("Phone"), {
      target: { value: "+593991112233" },
    });

    fireEvent.click(screen.getByRole("button", { name: "Schedule visit" }));

    await waitFor(() => {
      const conflictBanner = screen.getByTestId("visit-scheduling-conflict");
      expect(conflictBanner.textContent).toContain("HTTP 409");
      expect(conflictBanner.textContent).toContain("10-minute Redis lock");
    });

    // Inputs are preserved so the user only picks another time slot and retries.
    expect((screen.getByLabelText("Full name") as HTMLInputElement).value).toBe(
      "Santiago Lincango"
    );
    expect((screen.getByLabelText("Email") as HTMLInputElement).value).toBe(
      "santiago@example.com"
    );
    expect((screen.getByLabelText("Phone") as HTMLInputElement).value).toBe(
      "+593991112233"
    );

    fireEvent.change(screen.getByLabelText("Time slot"), {
      target: { value: "14:00-15:00" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Schedule visit" }));

    await waitFor(() => {
      expect(screen.getByTestId("visit-scheduling-success").textContent).toContain(
        "visit-retry-2"
      );
    });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("surfaces 409 conflict banner when queued offline visit resumes online against a locked slot", async () => {
    const queryClient = new QueryClient({
      defaultOptions: {
        queries: { retry: false },
        mutations: { networkMode: "offlineFirst", retry: 1, retryDelay: 10 },
      },
    });
    const cleanupBridge = setupOfflineSyncBridge(queryClient);

    const fetchMock = vi
      .fn<typeof fetch>()
      .mockRejectedValueOnce(new TypeError("Failed to fetch"))
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            title: "Slot Conflict",
            status: 409,
            detail: "Slot already locked while offline",
          }),
          { status: 409, headers: { "Content-Type": "application/json" } }
        )
      );

    const repo = new HttpVisitSchedulingRepository(
      new GatewayClient("https://api.qa.espacio.app", fetchMock)
    );

    try {
      render(
        <QueryClientProvider client={queryClient}>
          <VisitSchedulingView repository={repo} />
        </QueryClientProvider>
      );

      act(() => {
        window.dispatchEvent(new Event("offline"));
      });

      fireEvent.change(screen.getByLabelText("Property"), {
        target: { value: "00000000-0000-4000-8000-000000000001" },
      });
      fireEvent.change(screen.getByLabelText("Visit date"), {
        target: { value: futureDate(4) },
      });
      fireEvent.change(screen.getByLabelText("Time slot"), {
        target: { value: "10:00-11:00" },
      });
      fireEvent.change(screen.getByLabelText("Full name"), {
        target: { value: "Santiago Lincango" },
      });
      fireEvent.change(screen.getByLabelText("Email"), {
        target: { value: "santiago@example.com" },
      });
      fireEvent.change(screen.getByLabelText("Phone"), {
        target: { value: "+593991112233" },
      });

      fireEvent.click(screen.getByRole("button", { name: "Schedule visit" }));

      await waitFor(() => {
        expect(screen.getByTestId("visit-scheduling-queued")).toBeTruthy();
      });

      await act(async () => {
        window.dispatchEvent(new Event("online"));
      });

      await waitFor(() => {
        const conflictBanner = screen.getByTestId("visit-scheduling-conflict");
        expect(conflictBanner.textContent).toContain("10-minute Redis lock");
      });
      expect(fetchMock).toHaveBeenCalledTimes(2);
    } finally {
      cleanupBridge();
    }
  });
});
