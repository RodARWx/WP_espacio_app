import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import {
  VISIT_TIME_SLOTS,
  visitSchedulingSchema,
  type VisitSchedulingInput,
} from "../schemas/visitScheduling.schema";
import type { VisitSchedulingRepository } from "../ports/VisitSchedulingRepository";
import { HttpVisitSchedulingRepository } from "../adapters/HttpVisitSchedulingRepository";
import { useVisitSchedulingViewModel } from "../viewmodels/useVisitSchedulingViewModel";

/**
 * Select option used by the property selector.
 * `id` is the real property identifier sent to the backend.
 */
export interface PropertyOption {
  /** Property unique identifier. */
  id: string;
  /** Human-readable label shown in the selector. */
  label: string;
}

/**
 * Props for {@link VisitSchedulingView}.
 */
export interface VisitSchedulingViewProps {
  /** Repository implementation injected by the composition root (DIP). Defaults to HTTP gateway adapter. */
  repository?: VisitSchedulingRepository;
  /**
   * Existing properties available for scheduling.
   * Defaults to a small local list for demo/testing.
   */
  properties?: PropertyOption[];
}

const defaultVisitSchedulingRepository = new HttpVisitSchedulingRepository();

/**
 * Fallback property options used when the live catalog is unavailable.
 * Uses syntactically valid UUIDs so the backend can validate the request format.
 * Live catalog options are preferred when the Gateway responds.
 */
const DEFAULT_PROPERTIES: PropertyOption[] = [
  { id: "00000000-0000-4000-8000-000000000001", label: "Fallback property (QA/DEV UUID 0001)" },
  { id: "00000000-0000-4000-8000-000000000002", label: "Fallback property (QA/DEV UUID 0002)" },
  { id: "00000000-0000-4000-8000-000000000003", label: "Fallback property (QA/DEV UUID 0003)" },
];

/**
 * Returns tomorrow's date in `YYYY-MM-DD` format.
 * Used as a sensible default value for the date input.
 *
 * @returns ISO date string (date only).
 */
function getTomorrowDate(): string {
  const date = new Date();
  date.setDate(date.getDate() + 1);
  return date.toISOString().slice(0, 10);
}

/**
 * Visit Scheduling form view (FE-17 Phase A, GPWP-118).
 *
 * Renders the React Hook Form + Zod validated form for scheduling a visit
 * against an existing property. The component delegates submission state to
 * {@link useVisitSchedulingViewModel} and renders field-level validation errors.
 *
 * Notes:
 * - `main.tsx` / app wiring is intentionally not changed in Phase A.
 * - TanStack Query offline mutation integration will be added in FE-17 Phase B (GPWP-118).
 *
 * @param props - Component props.
 * @returns Visit scheduling section UI.
 */
export function VisitSchedulingView({
  repository = defaultVisitSchedulingRepository,
  properties = DEFAULT_PROPERTIES,
}: VisitSchedulingViewProps) {
  const vm = useVisitSchedulingViewModel(repository);
  const [submittedEmail, setSubmittedEmail] = useState<string | null>(null);

  const form = useForm<VisitSchedulingInput>({
    resolver: zodResolver(visitSchedulingSchema),
    defaultValues: {
      propertyId: "",
      visitDate: getTomorrowDate(),
      timeSlot: "09:00-10:00",
      visitorName: "",
      visitorEmail: "",
      visitorPhone: "",
      notes: "",
    },
    mode: "onBlur",
  });

  /**
   * Handles valid form submission.
   * Sends data through the ViewModel and resets personal fields while preserving
   * the selected property/date/slot for faster consecutive bookings.
   *
   * @param values - Validated visit scheduling form values.
   */
  const onSubmit = async (values: VisitSchedulingInput) => {
    setSubmittedEmail(null);
    const accepted = await vm.submit(values);
    if (!accepted) {
      return;
    }
    setSubmittedEmail(values.visitorEmail);
    form.reset({
      propertyId: values.propertyId,
      visitDate: values.visitDate,
      timeSlot: values.timeSlot,
      visitorName: "",
      visitorEmail: "",
      visitorPhone: "",
      notes: "",
    });
  };

  return (
    <section
      aria-label="Visit Scheduling"
      style={{
        padding: "1.25rem",
        borderRadius: "0.75rem",
        border: `1px solid ${vm.tokens.border}`,
        backgroundColor: vm.tokens.surface,
        marginBottom: "1.5rem",
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          flexWrap: "wrap",
          gap: "0.5rem",
          marginBottom: "0.5rem",
        }}
      >
        <h2 style={{ margin: 0, color: vm.tokens.primary }}>Schedule Visit</h2>
        <span
          data-testid="visit-network-indicator"
          style={{
            fontSize: "0.75rem",
            fontWeight: 600,
            padding: "0.2rem 0.6rem",
            borderRadius: "9999px",
            color: vm.tokens.surface,
            backgroundColor:
              vm.isOnline && !vm.isQueuedOffline
                ? vm.tokens.accent
                : vm.tokens.danger,
          }}
        >
          {vm.isQueuedOffline || !vm.isOnline
            ? "Queued offline — will sync automatically when reconnected"
            : "Online"}
        </span>
      </div>
      <p style={{ color: vm.tokens.muted, marginTop: 0 }}>
        Book a verified visit for an existing property. Fields marked with * are required.
      </p>

      <form onSubmit={form.handleSubmit(onSubmit)} noValidate>
        <label style={{ display: "block", marginBottom: "0.75rem" }}>
          <span>Property *</span>
          <select
            aria-label="Property"
            {...form.register("propertyId")}
            style={{ width: "100%", padding: "0.5rem", marginTop: "0.25rem" }}
          >
            <option value="">Select an existing property</option>
            {properties.map((property) => (
              <option key={property.id} value={property.id}>
                {property.label}
              </option>
            ))}
          </select>
          {form.formState.errors.propertyId && (
            <small role="alert" style={{ color: vm.tokens.danger }}>
              {form.formState.errors.propertyId.message}
            </small>
          )}
        </label>

        <label style={{ display: "block", marginBottom: "0.75rem" }}>
          <span>Visit date *</span>
          <input
            aria-label="Visit date"
            type="date"
            {...form.register("visitDate")}
            style={{ width: "100%", padding: "0.5rem", marginTop: "0.25rem" }}
          />
          {form.formState.errors.visitDate && (
            <small role="alert" style={{ color: vm.tokens.danger }}>
              {form.formState.errors.visitDate.message}
            </small>
          )}
        </label>

        <label style={{ display: "block", marginBottom: "0.75rem" }}>
          <span>Time slot *</span>
          <select
            aria-label="Time slot"
            {...form.register("timeSlot")}
            style={{ width: "100%", padding: "0.5rem", marginTop: "0.25rem" }}
          >
            {VISIT_TIME_SLOTS.map((slot) => (
              <option key={slot} value={slot}>
                {slot}
              </option>
            ))}
          </select>
          {form.formState.errors.timeSlot && (
            <small role="alert" style={{ color: vm.tokens.danger }}>
              {form.formState.errors.timeSlot.message}
            </small>
          )}
        </label>

        <label style={{ display: "block", marginBottom: "0.75rem" }}>
          <span>Full name *</span>
          <input
            aria-label="Full name"
            type="text"
            {...form.register("visitorName")}
            style={{ width: "100%", padding: "0.5rem", marginTop: "0.25rem" }}
          />
          {form.formState.errors.visitorName && (
            <small role="alert" style={{ color: vm.tokens.danger }}>
              {form.formState.errors.visitorName.message}
            </small>
          )}
        </label>

        <label style={{ display: "block", marginBottom: "0.75rem" }}>
          <span>Email *</span>
          <input
            aria-label="Email"
            type="email"
            {...form.register("visitorEmail")}
            style={{ width: "100%", padding: "0.5rem", marginTop: "0.25rem" }}
          />
          {form.formState.errors.visitorEmail && (
            <small role="alert" style={{ color: vm.tokens.danger }}>
              {form.formState.errors.visitorEmail.message}
            </small>
          )}
        </label>

        <label style={{ display: "block", marginBottom: "0.75rem" }}>
          <span>Phone *</span>
          <input
            aria-label="Phone"
            type="tel"
            placeholder="+593 99 999 9999"
            {...form.register("visitorPhone")}
            style={{ width: "100%", padding: "0.5rem", marginTop: "0.25rem" }}
          />
          {form.formState.errors.visitorPhone && (
            <small role="alert" style={{ color: vm.tokens.danger }}>
              {form.formState.errors.visitorPhone.message}
            </small>
          )}
        </label>

        <label style={{ display: "block", marginBottom: "0.75rem" }}>
          <span>Notes (optional)</span>
          <textarea
            aria-label="Notes"
            rows={3}
            {...form.register("notes")}
            style={{ width: "100%", padding: "0.5rem", marginTop: "0.25rem" }}
          />
          {form.formState.errors.notes && (
            <small role="alert" style={{ color: vm.tokens.danger }}>
              {form.formState.errors.notes.message}
            </small>
          )}
        </label>

        <button
          type="submit"
          disabled={vm.status === "submitting"}
          style={{
            backgroundColor: vm.tokens.accent,
            color: vm.tokens.surface,
            border: "none",
            borderRadius: "0.5rem",
            padding: "0.65rem 1rem",
            cursor: vm.status === "submitting" ? "wait" : "pointer",
          }}
        >
          {vm.status === "submitting" ? "Scheduling..." : "Schedule visit"}
        </button>
      </form>

      {vm.status === "queued" && (
        <div
          data-testid="visit-scheduling-queued"
          role="status"
          style={{
            marginTop: "0.75rem",
            padding: "0.75rem",
            border: `1px solid ${vm.tokens.border}`,
            borderRadius: "0.5rem",
            color: vm.tokens.primary,
          }}
        >
          <strong>Queued offline — will sync automatically when reconnected</strong>
        </div>
      )}

      {vm.status === "error" && vm.error && vm.isConflictError && (
        <div
          data-testid="visit-scheduling-conflict"
          role="alert"
          style={{
            marginTop: "0.75rem",
            padding: "0.85rem",
            border: `1px solid ${vm.tokens.warning}`,
            backgroundColor: vm.tokens.warningSurface,
            borderRadius: "0.5rem",
            color: vm.tokens.danger,
          }}
        >
          <strong>Time slot conflict (HTTP 409 — 10-minute Redis lock)</strong>
          <p style={{ margin: "0.3rem 0" }}>{vm.error}</p>
          <small style={{ color: vm.tokens.text }}>
            Your form entries were preserved. Select another time slot and submit again.
          </small>
        </div>
      )}

      {vm.status === "error" && vm.error && !vm.isConflictError && (
        <p role="alert" style={{ color: vm.tokens.danger, marginTop: "0.75rem" }}>
          {vm.error}
        </p>
      )}

      {vm.status === "success" && vm.result && (
        <div
          data-testid="visit-scheduling-success"
          style={{
            marginTop: "0.75rem",
            padding: "0.75rem",
            border: `1px solid ${vm.tokens.accent}`,
            borderRadius: "0.5rem",
          }}
        >
          <strong style={{ color: vm.tokens.accent }}>Visit scheduled</strong>
          <p style={{ margin: "0.25rem 0 0 0" }}>
            Visit {vm.result.visitId} for property {vm.result.propertyId} on {vm.result.visitDate} ({vm.result.timeSlot}).
          </p>
          {submittedEmail && <p style={{ margin: "0.25rem 0 0 0" }}>Confirmation target: {submittedEmail}</p>}
        </div>
      )}
    </section>
  );
}
