package com.espacio.backend.scheduling.lock;

import java.time.LocalDate;
import java.util.Objects;
import java.util.UUID;

/**
 * Canonical Redis lock key for INV-03 10-minute visit slot hold:
 * lock:timeslot:{spaceId}:{date}:{slot}
 */
public record TimeSlotLockKey(UUID spaceId, LocalDate date, String slot) {

    public TimeSlotLockKey {
        Objects.requireNonNull(spaceId, "spaceId is required");
        Objects.requireNonNull(date, "date is required");
        Objects.requireNonNull(slot, "slot is required");
        if (slot.isBlank() || slot.contains(":")) {
            throw new IllegalArgumentException("slot must be non-blank and must not contain ':'");
        }
    }

    public String asRedisKey() {
        return TimeSlotLockPolicy.KEY_PREFIX + ":" + spaceId + ":" + date + ":" + slot;
    }
}
