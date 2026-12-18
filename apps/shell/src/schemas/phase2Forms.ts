import { z } from "zod";

/**
 * Zod schema for the Phase 2 Space-Fit Evaluator form (INV-02).
 */
export const spaceFitEvaluatorSchema = z.object({
  widthMeters: z.coerce
    .number({ invalid_type_error: "Width must be a valid number" })
    .positive("Width must be greater than 0 m")
    .max(200, "Width cannot exceed 200 m"),
  lengthMeters: z.coerce
    .number({ invalid_type_error: "Length must be a valid number" })
    .positive("Length must be greater than 0 m")
    .max(200, "Length cannot exceed 200 m"),
  heightMeters: z.coerce
    .number({ invalid_type_error: "Clear height must be a valid number" })
    .min(1.5, "Clear height must be at least 1.5 m")
    .max(25, "Clear height cannot exceed 25 m"),
});

export type SpaceFitEvaluatorInput = z.infer<typeof spaceFitEvaluatorSchema>;

/**
 * Zod schema for the Phase 2 Verified Visit Booking form (INV-03).
 */
export const visitBookingSchema = z.object({
  propertyCode: z
    .string()
    .trim()
    .regex(/^[A-Za-z0-9-]{3,32}$/, "Property code must be 3-32 alphanumeric/hyphen characters"),
  visitorName: z
    .string()
    .trim()
    .min(2, "Full name must be at least 2 characters")
    .max(80, "Full name cannot exceed 80 characters"),
  visitorEmail: z
    .string()
    .trim()
    .email("Enter a valid email address"),
  preferredSlot: z
    .string()
    .trim()
    .min(1, "Select a verified visit time slot"),
});

export type VisitBookingInput = z.infer<typeof visitBookingSchema>;
