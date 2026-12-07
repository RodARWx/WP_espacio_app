package com.espacio.backend.scheduling.domain;

import com.espacio.backend.catalog.domain.DomainInvariantException;
import com.espacio.backend.shared.domain.AuditMetadata;
import java.time.Instant;
import java.util.Objects;
import java.util.UUID;

/**
 * VisitRequest aggregate for scheduling property visits with audit and soft-delete support.
 */
public final class VisitRequest {

    private final UUID visitId;
    private final UUID propertyId;
    private final String tenantId;
    private final String visitorName;
    private final String notes;
    private Instant slotStartAt;
    private Instant slotEndAt;
    private VisitStatus status;
    private AuditMetadata audit;

    public VisitRequest(
            UUID visitId,
            UUID propertyId,
            String tenantId,
            String visitorName,
            Instant slotStartAt,
            Instant slotEndAt,
            String notes,
            VisitStatus status,
            AuditMetadata audit
    ) {
        this.visitId = Objects.requireNonNull(visitId, "visitId is required");
        this.propertyId = Objects.requireNonNull(propertyId, "propertyId is required");
        this.tenantId = Objects.requireNonNull(tenantId, "tenantId is required");
        this.visitorName = visitorName == null || visitorName.isBlank() ? "Tenant" : visitorName;
        this.slotStartAt = Objects.requireNonNull(slotStartAt, "slotStartAt is required");
        this.slotEndAt = Objects.requireNonNull(slotEndAt, "slotEndAt is required");
        if (!slotEndAt.isAfter(slotStartAt)) {
            throw new DomainInvariantException("VISIT_SLOT_INVALID", "slotEndAt must be after slotStartAt");
        }
        this.notes = notes == null ? "" : notes;
        this.status = Objects.requireNonNull(status, "status is required");
        this.audit = audit == null ? AuditMetadata.create(tenantId) : audit;
    }

    public void updateScheduleOrStatus(
            Instant newStartAt,
            Instant newEndAt,
            VisitStatus newStatus,
            String actorId
    ) {
        if (isDeleted()) {
            throw new DomainInvariantException("VISIT_DELETED", "VisitRequest has been logically deleted: " + visitId);
        }
        if (newStartAt != null && newEndAt != null) {
            if (!newEndAt.isAfter(newStartAt)) {
                throw new DomainInvariantException("VISIT_SLOT_INVALID", "slotEndAt must be after slotStartAt");
            }
            this.slotStartAt = newStartAt;
            this.slotEndAt = newEndAt;
        }
        if (newStatus != null && newStatus != VisitStatus.DELETED) {
            this.status = newStatus;
        }
        this.audit = this.audit.touch(actorId);
    }

    public void softDelete(String actorId) {
        if (isDeleted()) {
            return;
        }
        this.status = VisitStatus.DELETED;
        this.audit = this.audit.softDelete(actorId);
    }

    public boolean isDeleted() {
        return status == VisitStatus.DELETED || audit.isDeleted();
    }

    public UUID visitId() {
        return visitId;
    }

    public UUID propertyId() {
        return propertyId;
    }

    public String tenantId() {
        return tenantId;
    }

    public String visitorName() {
        return visitorName;
    }

    public Instant slotStartAt() {
        return slotStartAt;
    }

    public Instant slotEndAt() {
        return slotEndAt;
    }

    public String notes() {
        return notes;
    }

    public VisitStatus status() {
        return status;
    }

    public AuditMetadata audit() {
        return audit;
    }
}
