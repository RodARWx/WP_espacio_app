import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { VisitSchedulingView } from "../src/views/VisitSchedulingView";
import { visitSchedulingSchema } from "../src/schemas/visitScheduling.schema";
import type { VisitSchedulingRepository } from "../src/ports/VisitSchedulingRepository";

/**
 * Renders UI inside an isolated TanStack QueryClientProvider for tests.
 *
 * @param ui - React node to render.
 */
function renderWithQueryClient(ui: ReactNode) {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  });
  return render(<QueryClientProvider client={queryClient}>{ui}</QueryClientProvider>);
}

/**
 * Ensures a clean DOM between tests.
 */
afterEach(() => {
  cleanup();
});

/**
 * Creates a mock VisitSchedulingRepository with a Vitest spy.
 *
 * @returns Mock repository that resolves with a fixed visit response.
 */
function makeRepository(): VisitSchedulingRepository {
  return {
    scheduleVisit: vi.fn(async (request) => ({
      visitId: "visit-123",
      propertyId: request.propertyId,
      visitDate: request.visitDate,
      timeSlot: request.timeSlot,
      status: "PENDING_CONFIRMATION" as const,
      lockExpiresAt: "2026-12-10T15:10:00.000Z",
      createdAt: "2026-12-10T15:00:00.000Z",
    })),
  };
}

/**
 * Builds a YYYY-MM-DD date string in the future for deterministic valid-form tests.
 *
 * @param daysAhead - Number of days to add to today's date.
 * @returns Future date string (date only).
 */
function futureDate(daysAhead = 1): string {
  const date = new Date();
  date.setDate(date.getDate() + daysAhead);
  return date.toISOString().slice(0, 10);
}

describe("visitSchedulingSchema", () => {
  it("rejects invalid payloads with field-level errors", () => {
    const result = visitSchedulingSchema.safeParse({
      propertyId: "",
      visitDate: "2020-01-01",
      timeSlot: "invalid-slot",
      visitorName: "ab",
      visitorEmail: "not-an-email",
      visitorPhone: "12",
      notes: "x".repeat(301),
    });

    expect(result.success).toBe(false);
    if (!result.success) {
      const fields = result.error.flatten().fieldErrors;
      expect(fields.propertyId?.[0]).toContain("Select an existing property");
      expect(fields.visitDate?.[0]).toContain("future");
      expect(fields.timeSlot?.[0]).toBeTruthy();
      expect(fields.visitorName?.[0]).toContain("at least 3");
      expect(fields.visitorEmail?.[0]).toContain("valid email");
      expect(fields.visitorPhone?.[0]).toContain("valid phone");
      expect(fields.notes?.[0]).toContain("300");
    }
  });

  it("accepts a valid payload", () => {
    const result = visitSchedulingSchema.safeParse({
      propertyId: "00000000-0000-4000-8000-000000000001",
      visitDate: futureDate(2),
      timeSlot: "10:00-11:00",
      visitorName: "Ioshua Rosero",
      visitorEmail: "ioshua@example.com",
      visitorPhone: "+593991234567",
      notes: "Please confirm parking availability.",
    });

    expect(result.success).toBe(true);
  });
});

describe("VisitSchedulingView (RHF + Zod)", () => {
  it("shows validation errors and blocks submit when form is invalid", async () => {
    const repo = makeRepository();
    renderWithQueryClient(<VisitSchedulingView repository={repo} />);

    fireEvent.change(screen.getByLabelText("Full name"), { target: { value: "ab" } });
    fireEvent.change(screen.getByLabelText("Email"), { target: { value: "bad-email" } });
    fireEvent.change(screen.getByLabelText("Phone"), { target: { value: "123" } });
    fireEvent.change(screen.getByLabelText("Visit date"), { target: { value: "2020-01-01" } });
    fireEvent.click(screen.getByRole("button", { name: "Schedule visit" }));

    await waitFor(() => {
      const alerts = screen.getAllByRole("alert").map((n) => n.textContent);
      expect(alerts).toContain("Select an existing property");
      expect(screen.getByText("Visit date must be in the future")).toBeTruthy();
      expect(screen.getByText("Full name must be at least 3 characters")).toBeTruthy();
      expect(screen.getByText("Enter a valid email address")).toBeTruthy();
      expect(screen.getByText("Enter a valid phone number")).toBeTruthy();
    });

    expect(repo.scheduleVisit).not.toHaveBeenCalled();
    expect(screen.queryByTestId("visit-scheduling-success")).toBeNull();
  });

  it("submits valid data through the repository port", async () => {
    const repo = makeRepository();
    renderWithQueryClient(<VisitSchedulingView repository={repo} />);

    fireEvent.change(screen.getByLabelText("Property"), {
      target: { value: "00000000-0000-4000-8000-000000000001" },
    });
    fireEvent.change(screen.getByLabelText("Visit date"), { target: { value: futureDate(3) } });
    fireEvent.change(screen.getByLabelText("Time slot"), { target: { value: "11:00-12:00" } });
    fireEvent.change(screen.getByLabelText("Full name"), { target: { value: "Ioshua Rosero" } });
    fireEvent.change(screen.getByLabelText("Email"), { target: { value: "ioshua@example.com" } });
    fireEvent.change(screen.getByLabelText("Phone"), { target: { value: "+593991234567" } });
    fireEvent.change(screen.getByLabelText("Notes (optional)"), { target: { value: "Need parking access." } });

    fireEvent.click(screen.getByRole("button", { name: "Schedule visit" }));

    await waitFor(() => {
      expect(repo.scheduleVisit).toHaveBeenCalledTimes(1);
    });

    expect(repo.scheduleVisit).toHaveBeenCalledWith({
      propertyId: "00000000-0000-4000-8000-000000000001",
      visitDate: futureDate(3),
      timeSlot: "11:00-12:00",
      visitorName: "Ioshua Rosero",
      visitorEmail: "ioshua@example.com",
      visitorPhone: "+593991234567",
      notes: "Need parking access.",
      idempotencyKey: expect.any(String),
    });

    await waitFor(() => {
      expect(screen.getByTestId("visit-scheduling-success").textContent).toContain("visit-123");
      expect(screen.getByTestId("visit-scheduling-success").textContent).toContain("00000000-0000-4000-8000-000000000001");
    });
  });
});
