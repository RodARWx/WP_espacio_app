package com.espacio.backend.scheduling.domain;

import java.time.LocalDate;
import java.util.Objects;
import java.util.UUID;

public record TimeSlot(
        UUID timeSlotId,
        UUID propertyId,
        LocalDate date,
        String slot,
        TimeSlotStatus status
) {

    public TimeSlot {
        Objects.requireNonNull(timeSlotId, "timeSlotId is required");
        Objects.requireNonNull(propertyId, "propertyId is required");
        Objects.requireNonNull(date, "date is required");
        Objects.requireNonNull(slot, "slot is required");
        Objects.requireNonNull(status, "status is required");
        if (slot.isBlank() || slot.contains(":")) {
            throw new IllegalArgumentException("slot must be non-blank and must not contain ':'");
        }
    }
}
