package com.espacio.backend.scheduling.domain;

import java.time.Instant;
import java.util.Objects;
import java.util.UUID;

public record VisitRequest(
        UUID visitRequestId,
        UUID timeSlotId,
        UUID propertyId,
        UUID tenantId,
        VisitStatus status,
        int lockTtlMinutes,
        String lockKey,
        Instant lockExpiresAt
) {

    public VisitRequest {
        Objects.requireNonNull(visitRequestId, "visitRequestId is required");
        Objects.requireNonNull(timeSlotId, "timeSlotId is required");
        Objects.requireNonNull(propertyId, "propertyId is required");
        Objects.requireNonNull(tenantId, "tenantId is required");
        Objects.requireNonNull(status, "status is required");
        Objects.requireNonNull(lockKey, "lockKey is required");
        Objects.requireNonNull(lockExpiresAt, "lockExpiresAt is required");
        if (lockTtlMinutes <= 0) {
            throw new IllegalArgumentException("lockTtlMinutes must be positive");
        }
    }
}
