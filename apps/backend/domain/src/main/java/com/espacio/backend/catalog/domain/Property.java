package com.espacio.backend.catalog.domain;

import com.espacio.backend.shared.domain.AuditMetadata;
import java.util.List;
import java.util.Objects;
import java.util.UUID;

public final class Property {

    private final UUID propertyId;
    private final String landlordId;
    private String title;
    private String zone;
    private String propertyKind;
    private long monthlyRentCents;
    private List<RoomDimension> rooms;
    private AccessSpecification accessSpecification;
    private PropertyStatus status;
    private AuditMetadata audit;

    public Property(
            UUID propertyId,
            String landlordId,
            String title,
            List<RoomDimension> rooms,
            AccessSpecification accessSpecification,
            PropertyStatus status
    ) {
        this(
                propertyId,
                landlordId,
                title,
                "Quito Norte",
                "COMMERCIAL_RETAIL",
                100_000L,
                rooms,
                accessSpecification,
                status,
                AuditMetadata.create(landlordId)
        );
    }

    public Property(
            UUID propertyId,
            String landlordId,
            String title,
            String zone,
            String propertyKind,
            long monthlyRentCents,
            List<RoomDimension> rooms,
            AccessSpecification accessSpecification,
            PropertyStatus status,
            AuditMetadata audit
    ) {
        this.propertyId = Objects.requireNonNull(propertyId, "propertyId is required");
        this.landlordId = Objects.requireNonNull(landlordId, "landlordId is required");
        this.title = Objects.requireNonNull(title, "title is required");
        this.zone = zone == null || zone.isBlank() ? "Quito Norte" : zone;
        this.propertyKind = propertyKind == null || propertyKind.isBlank() ? "COMMERCIAL_RETAIL" : propertyKind;
        if (monthlyRentCents <= 0) {
            throw new DomainInvariantException("PROPERTY_RENT_INVALID", "monthlyRentCents must be positive");
        }
        this.monthlyRentCents = monthlyRentCents;
        this.rooms = rooms == null ? List.of() : List.copyOf(rooms);
        this.accessSpecification = accessSpecification;
        this.status = Objects.requireNonNull(status, "status is required");
        this.audit = audit == null ? AuditMetadata.create(landlordId) : audit;
    }

    public void publish() {
        ensureNotDeleted();
        if (status != PropertyStatus.DRAFT) {
            throw new DomainInvariantException(
                    "INV_01_INVALID_STATE",
                    "Only DRAFT properties can be published"
            );
        }
        boolean hasValidRoom = !rooms.isEmpty() && rooms.stream().allMatch(RoomDimension::isValidPositive);
        boolean hasCompleteAccess = accessSpecification != null && accessSpecification.isComplete();
        if (!hasValidRoom || !hasCompleteAccess) {
            throw new DomainInvariantException(
                    "INV_01_SPATIAL_INCOMPLETE",
                    "Cannot publish Property in DRAFT without at least one RoomDimension > 0 and complete AccessSpecification."
            );
        }
        this.status = PropertyStatus.AVAILABLE;
        this.audit = this.audit.touch(landlordId);
    }

    public void updateDetails(
            String title,
            String zone,
            String propertyKind,
            long monthlyRentCents,
            String actorId
    ) {
        ensureNotDeleted();
        if (title != null && !title.isBlank()) {
            this.title = title;
        }
        if (zone != null && !zone.isBlank()) {
            this.zone = zone;
        }
        if (propertyKind != null && !propertyKind.isBlank()) {
            this.propertyKind = propertyKind;
        }
        if (monthlyRentCents > 0) {
            this.monthlyRentCents = monthlyRentCents;
        }
        this.audit = this.audit.touch(actorId);
    }

    public void softDelete(String actorId) {
        if (isDeleted()) {
            return;
        }
        this.status = PropertyStatus.DELETED;
        this.audit = this.audit.softDelete(actorId);
    }

    public boolean isDeleted() {
        return status == PropertyStatus.DELETED || audit.isDeleted();
    }

    private void ensureNotDeleted() {
        if (isDeleted()) {
            throw new DomainInvariantException("PROPERTY_DELETED", "Property has been logically deleted: " + propertyId);
        }
    }

    public UUID propertyId() {
        return propertyId;
    }

    public String landlordId() {
        return landlordId;
    }

    public String title() {
        return title;
    }

    public String zone() {
        return zone;
    }

    public String propertyKind() {
        return propertyKind;
    }

    public long monthlyRentCents() {
        return monthlyRentCents;
    }

    public List<RoomDimension> rooms() {
        return rooms;
    }

    public AccessSpecification accessSpecification() {
        return accessSpecification;
    }

    public PropertyStatus status() {
        return status;
    }

    public AuditMetadata audit() {
        return audit;
    }
}
