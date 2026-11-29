package com.espacio.backend.catalog.domain;

import java.util.List;
import java.util.Objects;
import java.util.UUID;

public final class Property {

    private final UUID propertyId;
    private final String landlordId;
    private final String title;
    private final List<RoomDimension> rooms;
    private final AccessSpecification accessSpecification;
    private PropertyStatus status;

    public Property(
            UUID propertyId,
            String landlordId,
            String title,
            List<RoomDimension> rooms,
            AccessSpecification accessSpecification,
            PropertyStatus status
    ) {
        this.propertyId = Objects.requireNonNull(propertyId, "propertyId is required");
        this.landlordId = Objects.requireNonNull(landlordId, "landlordId is required");
        this.title = Objects.requireNonNull(title, "title is required");
        this.rooms = rooms == null ? List.of() : List.copyOf(rooms);
        this.accessSpecification = accessSpecification;
        this.status = Objects.requireNonNull(status, "status is required");
    }

    public void publish() {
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

    public List<RoomDimension> rooms() {
        return rooms;
    }

    public AccessSpecification accessSpecification() {
        return accessSpecification;
    }

    public PropertyStatus status() {
        return status;
    }
}
