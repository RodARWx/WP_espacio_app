import { z } from "zod";

/**
 * Allowed booking time slots for visit scheduling.
 * Each value represents a one-hour range in 24-hour format.
 */
export const VISIT_TIME_SLOTS = [
  "09:00-10:00",
  "10:00-11:00",
  "11:00-12:00",
  "12:00-13:00",
  "13:00-14:00",
  "14:00-15:00",
  "15:00-16:00",
  "16:00-17:00",
] as const;

/**
 * Zod enum schema that validates the selected time slot against the
 * supported {@link VISIT_TIME_SLOTS} list.
 */
const timeSlotSchema = z.enum(VISIT_TIME_SLOTS, {
  errorMap: () => ({ message: "Select a valid time slot" }),
});

/**
 * Zod schema for the E2E Visit Scheduling flow (FE-17 Phase A, GPWP-118).
 *
 * The form schedules a visit against an existing property selected by
 * `propertyId` (free-text property input is intentionally not allowed).
 *
 * Validation rules:
 * - `propertyId`: required, non-empty trimmed string (existing property ID).
 * - `visitDate`: required valid ISO date string and must be a future date.
 * - `timeSlot`: required and must match one supported time slot.
 * - `visitorName`: required, trimmed, 3-80 characters.
 * - `visitorEmail`: required valid email address.
 * - `visitorPhone`: required phone number (7-20 chars, digits/spaces/hyphen, optional +).
 * - `notes`: optional, max 300 characters.
 */
export const visitSchedulingSchema = z.object({
  /** Existing property identifier selected from the catalog (never free text). */
  propertyId: z
    .string()
    .trim()
    .min(1, "Select an existing property"),

  /** Requested visit date (YYYY-MM-DD). Must be a valid future calendar date. */
  visitDate: z
    .string()
    .trim()
    .min(1, "Visit date is required")
    .refine((value) => !Number.isNaN(Date.parse(value)), {
      message: "Visit date must be a valid date",
    })
    .refine(
      (value) => {
        const selected = new Date(`${value}T00:00:00`);
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        return selected > today;
      },
      { message: "Visit date must be in the future" }
    ),

  /** Structured booking slot selected by the visitor. */
  timeSlot: timeSlotSchema,

  /** Visitor full name used for booking contact/identification. */
  visitorName: z
    .string()
    .trim()
    .min(3, "Full name must be at least 3 characters")
    .max(80, "Full name cannot exceed 80 characters"),

  /** Visitor contact email address. */
  visitorEmail: z
    .string()
    .trim()
    .email("Enter a valid email address"),

  /** Visitor contact phone number. */
  visitorPhone: z
    .string()
    .trim()
    .regex(/^\+?[0-9\s-]{7,20}$/, "Enter a valid phone number"),

  /** Optional notes for the host (limited length to avoid oversized payloads). */
  notes: z
    .string()
    .trim()
    .max(300, "Notes cannot exceed 300 characters")
    .optional()
    .or(z.literal("")),
});

/**
 * Type-safe input inferred from {@link visitSchedulingSchema}.
 * Used by the form, ViewModel, and repository contract.
 */
export type VisitSchedulingInput = z.infer<typeof visitSchedulingSchema>;

/** Union type of supported visit time slot values. */
export type VisitTimeSlot = (typeof VISIT_TIME_SLOTS)[number];
