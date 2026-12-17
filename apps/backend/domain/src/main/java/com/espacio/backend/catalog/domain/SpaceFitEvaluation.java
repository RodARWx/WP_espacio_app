package com.espacio.backend.catalog.domain;

import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

public final class SpaceFitEvaluation {

    public enum Verdict {
        FIT,
        TIGHT,
        NO_FIT
    }

    public enum ConstraintType {
        DOOR_WIDTH,
        DOOR_HEIGHT,
        ROOM_HEIGHT,
        ROOM_AREA
    }

    public record SpaceFitItem(String name, double length, double width, double height, int quantity) {
        public SpaceFitItem {
            if (quantity < 1) {
                throw new IllegalArgumentException("Quantity must be at least 1");
            }
        }
    }

    public record Bottleneck(
            String itemName,
            ConstraintType constraint,
            double requiredMeters,
            double availableMeters,
            String message
    ) {}

    public record Result(
            UUID propertyId,
            Verdict verdict,
            double requiredAreaWithCirculation,
            double availableRoomArea,
            List<Bottleneck> bottlenecks
    ) {}

    private SpaceFitEvaluation() {}

    public static Result evaluate(
            Property property,
            String targetRoomName,
            double circulationFactor,
            List<SpaceFitItem> items
    ) {
        RoomDimension targetRoom = property.rooms().stream()
                .filter(r -> targetRoomName == null || r.name().equalsIgnoreCase(targetRoomName))
                .findFirst()
                .orElseThrow(() -> new DomainInvariantException(
                        "INV_02_ROOM_NOT_FOUND",
                        "Target room not found in property spatial sheet"
                ));

        AccessSpecification access = property.accessSpecification();
        if (access == null || !access.isComplete()) {
            throw new DomainInvariantException(
                    "INV_02_ACCESS_INCOMPLETE",
                    "Property access specification is missing or incomplete for Space Fit evaluation."
            );
        }
        List<Bottleneck> bottlenecks = new ArrayList<>();
        double rawFootprint = 0.0;

        for (SpaceFitItem item : items) {
            double minHorizontal = Math.min(item.length(), item.width());
            if (minHorizontal > access.mainDoorWidth()) {
                bottlenecks.add(new Bottleneck(
                        item.name(),
                        ConstraintType.DOOR_WIDTH,
                        minHorizontal,
                        access.mainDoorWidth(),
                        "Item minimum footprint (" + minHorizontal + " m) exceeds mainDoorWidth (" + access.mainDoorWidth() + " m)."
                ));
            }
            if (item.height() > access.mainDoorHeight()) {
                bottlenecks.add(new Bottleneck(
                        item.name(),
                        ConstraintType.DOOR_HEIGHT,
                        item.height(),
                        access.mainDoorHeight(),
                        "Item height (" + item.height() + " m) exceeds mainDoorHeight (" + access.mainDoorHeight() + " m)."
                ));
            }
            if (item.height() > targetRoom.height()) {
                bottlenecks.add(new Bottleneck(
                        item.name(),
                        ConstraintType.ROOM_HEIGHT,
                        item.height(),
                        targetRoom.height(),
                        "Item height (" + item.height() + " m) exceeds room ceiling height (" + targetRoom.height() + " m)."
                ));
            }
            rawFootprint += (item.length() * item.width()) * item.quantity();
        }

        double factor = circulationFactor > 0.0 ? circulationFactor : 1.3;
        double requiredArea = Math.round((rawFootprint * factor) * 100.0) / 100.0;
        double availableArea = targetRoom.usableArea();

        if (requiredArea > availableArea) {
            bottlenecks.add(new Bottleneck(
                    "COMBINED_FOOTPRINT",
                    ConstraintType.ROOM_AREA,
                    requiredArea,
                    availableArea,
                    "Required area with circulation (" + requiredArea + " m2) exceeds room usableArea (" + availableArea + " m2)."
            ));
        }

        Verdict verdict;
        if (!bottlenecks.isEmpty()) {
            verdict = Verdict.NO_FIT;
        } else if (requiredArea >= availableArea * 0.85) {
            verdict = Verdict.TIGHT;
        } else {
            verdict = Verdict.FIT;
        }

        return new Result(property.propertyId(), verdict, requiredArea, availableArea, List.copyOf(bottlenecks));
    }
}
