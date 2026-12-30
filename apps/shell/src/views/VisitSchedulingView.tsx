import { useEffect, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { Badge, Button, Card, Input, Select, Toast } from "@espacio/ui";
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
  /** Optional pre-selected property ID passed from catalog or QR navigation. */
  selectedPropertyId?: string | null;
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
  selectedPropertyId = null,
}: VisitSchedulingViewProps) {
  const vm = useVisitSchedulingViewModel(repository);
  const [submittedEmail, setSubmittedEmail] = useState<string | null>(null);

  const form = useForm<VisitSchedulingInput>({
    resolver: zodResolver(visitSchedulingSchema),
    defaultValues: {
      propertyId: selectedPropertyId ?? "",
      visitDate: getTomorrowDate(),
      timeSlot: "09:00-10:00",
      visitorName: "",
      visitorEmail: "",
      visitorPhone: "",
      notes: "",
    },
    mode: "onBlur",
  });

  useEffect(() => {
    if (!selectedPropertyId) {
      return;
    }
    const current = form.getValues("propertyId");
    const optionAvailable = properties.some((p) => p.id === selectedPropertyId);
    if (optionAvailable && (!current || current === selectedPropertyId)) {
      form.setValue("propertyId", selectedPropertyId, { shouldValidate: true });
    }
  }, [form, selectedPropertyId, properties]);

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
    <section aria-label="Visit Scheduling" style={{ marginBottom: "1.5rem" }}>
      <Card>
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
          <span data-testid="visit-network-indicator">
            <Badge tone={vm.isQueuedOffline || !vm.isOnline ? "danger" : "success"}>
              {vm.isQueuedOffline || !vm.isOnline
                ? "Queued offline — will sync automatically when reconnected"
                : "Online"}
            </Badge>
          </span>
        </div>
        <p style={{ color: vm.tokens.muted, marginTop: 0 }}>
          Book a verified visit for an existing property. Fields marked with * are required.
        </p>

        <form onSubmit={form.handleSubmit(onSubmit)} noValidate style={{ display: "grid", gap: "0.75rem" }}>
          <Select
            id="visit-property-select"
            label="Property *"
            aria-label="Property"
            options={[
              { value: "", label: "Select an existing property" },
              ...properties.map((p) => ({ value: p.id, label: p.label })),
            ]}
            error={form.formState.errors.propertyId?.message}
            {...form.register("propertyId")}
          />

          <Input
            id="visit-date-input"
            label="Visit date *"
            aria-label="Visit date"
            type="date"
            error={form.formState.errors.visitDate?.message}
            {...form.register("visitDate")}
          />

          <Select
            id="visit-slot-select"
            label="Time slot *"
            aria-label="Time slot"
            options={VISIT_TIME_SLOTS.map((slot) => ({ value: slot, label: slot }))}
            error={form.formState.errors.timeSlot?.message}
            {...form.register("timeSlot")}
          />

          <Input
            id="visit-name-input"
            label="Full name *"
            aria-label="Full name"
            type="text"
            error={form.formState.errors.visitorName?.message}
            {...form.register("visitorName")}
          />

          <Input
            id="visit-email-input"
            label="Email *"
            aria-label="Email"
            type="email"
            error={form.formState.errors.visitorEmail?.message}
            {...form.register("visitorEmail")}
          />

          <Input
            id="visit-phone-input"
            label="Phone *"
            aria-label="Phone"
            type="tel"
            placeholder="+593 99 999 9999"
            error={form.formState.errors.visitorPhone?.message}
            {...form.register("visitorPhone")}
          />

          <div className="espacio-field">
            <label className="espacio-field__label" htmlFor="visit-notes-input">
              Notes (optional)
            </label>
            <textarea
              id="visit-notes-input"
              aria-label="Notes"
              rows={3}
              className="espacio-field__control"
              {...form.register("notes")}
            />
            {form.formState.errors.notes && (
              <small role="alert" className="espacio-field__error">
                {form.formState.errors.notes.message}
              </small>
            )}
          </div>

          <div>
            <Button type="submit" variant="primary" disabled={vm.status === "submitting"}>
              {vm.status === "submitting" ? "Scheduling..." : "Schedule visit"}
            </Button>
          </div>
        </form>

        {vm.status === "queued" && (
          <div data-testid="visit-scheduling-queued" style={{ marginTop: "0.75rem" }}>
            <Toast tone="warning" message="Queued offline — will sync automatically when reconnected" />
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
            <Toast tone="warning" message="Time slot conflict (HTTP 409 — 10-minute Redis lock)" />
            <p style={{ margin: "0.5rem 0 0.3rem 0" }}>{vm.error}</p>
            <small style={{ color: vm.tokens.text }}>
              Your form entries were preserved. Select another time slot and submit again.
            </small>
          </div>
        )}

        {vm.status === "error" && vm.error && !vm.isConflictError && (
          <p role="alert" className="espacio-field__error" style={{ marginTop: "0.75rem" }}>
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
            <Toast tone="success" message="Visit scheduled" />
            <p style={{ margin: "0.5rem 0 0 0" }}>
              Visit {vm.result.visitId} for property {vm.result.propertyId} on {vm.result.visitDate} ({vm.result.timeSlot}).
            </p>
            {submittedEmail && <p style={{ margin: "0.25rem 0 0 0" }}>Confirmation target: {submittedEmail}</p>}
          </div>
        )}
      </Card>
    </section>
  );
}
