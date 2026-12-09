package com.espacio.backend.shared.domain;

import java.time.Instant;
import java.util.Objects;

/**
 * Immutable audit and soft-delete metadata shared across domain aggregates.
 * Maps to MySQL audit/soft-delete columns and MongoDB document audit fields.
 */
public record AuditMetadata(
        String userId,
        Instant createdAt,
        Instant updatedAt,
        String updatedBy,
        RecordStatus status,
        Instant deletedAt
) {
    public enum RecordStatus {
        ACTIVE,
        DELETED
    }

    public AuditMetadata {
        Objects.requireNonNull(userId, "userId is required");
        Objects.requireNonNull(createdAt, "createdAt is required");
        Objects.requireNonNull(updatedAt, "updatedAt is required");
        Objects.requireNonNull(status, "status is required");
    }

    public static AuditMetadata create(String userId) {
        Instant now = Instant.now();
        return new AuditMetadata(userId, now, now, userId, RecordStatus.ACTIVE, null);
    }

    public AuditMetadata touch(String actorId) {
        String resolvedActor = actorId == null || actorId.isBlank() ? userId : actorId;
        return new AuditMetadata(userId, createdAt, Instant.now(), resolvedActor, status, deletedAt);
    }

    public AuditMetadata softDelete(String actorId) {
        String resolvedActor = actorId == null || actorId.isBlank() ? userId : actorId;
        Instant now = Instant.now();
        return new AuditMetadata(userId, createdAt, now, resolvedActor, RecordStatus.DELETED, now);
    }

    public boolean isDeleted() {
        return status == RecordStatus.DELETED || deletedAt != null;
    }
}
