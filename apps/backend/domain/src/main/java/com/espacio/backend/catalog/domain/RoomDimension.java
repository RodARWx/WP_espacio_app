package com.espacio.backend.catalog.domain;

import java.util.Objects;

public record RoomDimension(
        String name,
        double length,
        double width,
        double height
) {
    public RoomDimension {
        Objects.requireNonNull(name, "Room name is required");
        if (name.isBlank()) {
            throw new IllegalArgumentException("Room name must not be blank");
        }
        if (length < 0 || width < 0 || height < 0) {
            throw new DomainInvariantException(
                    "ROOM_DIMENSION_INVALID",
                    "Room dimensions must not be negative"
            );
        }
    }

    public double usableArea() {
        return Math.round((length * width) * 100.0) / 100.0;
    }

    public boolean isValidPositive() {
        return length > 0.0 && width > 0.0 && height > 0.0;
    }
}
