package com.espacio.backend.catalog.domain;

public record AccessSpecification(
        double mainDoorWidth,
        double mainDoorHeight,
        int floorLevel,
        boolean hasElevator
) {
    public boolean isComplete() {
        return mainDoorWidth > 0.0 && mainDoorHeight > 0.0;
    }
}
