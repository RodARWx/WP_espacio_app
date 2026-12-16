package com.espacio.backend.catalog.domain;

public record AccessSpecification(
        double mainDoorWidth,
        double mainDoorHeight,
        int floorLevel,
        boolean hasElevator
) {
    public AccessSpecification {
        if (mainDoorWidth < 0 || mainDoorHeight < 0) {
            throw new DomainInvariantException(
                    "ACCESS_SPEC_INVALID",
                    "Access specification dimensions must not be negative"
            );
        }
        if (floorLevel < 0) {
            throw new DomainInvariantException(
                    "ACCESS_SPEC_INVALID",
                    "Access specification floorLevel must not be negative"
            );
        }
    }

    public boolean isComplete() {
        return mainDoorWidth > 0.0 && mainDoorHeight > 0.0;
    }
}
