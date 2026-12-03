import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { Phase2FormsView } from "../src/views/Phase2FormsView";

afterEach(() => {
  cleanup();
});

describe("Phase2FormsView (Zod + React Hook Form)", () => {
  it("blocks invalid visit submission and renders Zod validation errors", async () => {
    render(<Phase2FormsView />);

    fireEvent.change(screen.getByLabelText("Email"), {
      target: { value: "not-an-email" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Request Visit" }));

    await waitFor(() => {
      expect(screen.getByText("Enter a valid email address")).toBeTruthy();
      expect(screen.getByText("Full name must be at least 2 characters")).toBeTruthy();
      expect(screen.getByText("Select a verified visit time slot")).toBeTruthy();
    });
    expect(screen.queryByTestId("booking-success")).toBeNull();
  });

  it("submits valid Space-Fit and Visit Booking forms through handleSubmit", async () => {
    render(<Phase2FormsView />);

    fireEvent.click(screen.getByRole("button", { name: "Evaluate Fit" }));
    await waitFor(() => {
      expect(screen.getByTestId("space-fit-success").textContent).toContain("24.00 m²");
    });

    fireEvent.change(screen.getByLabelText("Full Name"), {
      target: { value: "Rodrigo Sango" },
    });
    fireEvent.change(screen.getByLabelText("Email"), {
      target: { value: "rodrigo@espacio.app" },
    });
    fireEvent.change(screen.getByLabelText("Preferred Time Slot"), {
      target: { value: "2026-12-05T10:00" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Request Visit" }));

    await waitFor(() => {
      expect(screen.getByTestId("booking-success").textContent).toContain("ESP-2026-01");
    });
  });
});
