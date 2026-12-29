package com.espacio.backend.catalog.infrastructure.adapter.in.web;

import com.espacio.backend.catalog.application.port.in.GetPublicPropertyUseCase;
import com.espacio.backend.catalog.domain.AccessSpecification;
import com.espacio.backend.catalog.domain.Property;
import com.espacio.backend.catalog.domain.RoomDimension;
import java.util.List;
import java.util.UUID;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/public/properties")
public class PublicPropertyController {

    private final GetPublicPropertyUseCase getPublicPropertyUseCase;

    public PublicPropertyController(GetPublicPropertyUseCase getPublicPropertyUseCase) {
        this.getPublicPropertyUseCase = getPublicPropertyUseCase;
    }

    @GetMapping
    public ResponseEntity<List<PublicPropertyResponse>> listPublicProperties() {
        List<PublicPropertyResponse> items = getPublicPropertyUseCase.listPublicProperties().stream()
                .map(PublicPropertyResponse::from)
                .toList();
        return ResponseEntity.ok(items);
    }

    @GetMapping("/{code}")
    public ResponseEntity<PublicPropertyResponse> getByPublicCode(@PathVariable String code) {
        Property property = getPublicPropertyUseCase.getPublicProperty(code);
        return ResponseEntity.ok(PublicPropertyResponse.from(property));
    }

    public record PublicPropertyResponse(
            String code,
            UUID propertyId,
            String title,
            String zone,
            String propertyKind,
            long monthlyRentCents,
            String status,
            List<RoomResponse> rooms,
            AccessResponse accessSpecification
    ) {
        static PublicPropertyResponse from(Property property) {
            return new PublicPropertyResponse(
                    property.publicCode(),
                    property.propertyId(),
                    property.title(),
                    property.zone(),
                    property.propertyKind(),
                    property.monthlyRentCents(),
                    property.status().name(),
                    property.rooms().stream().map(RoomResponse::from).toList(),
                    AccessResponse.from(property.accessSpecification())
            );
        }
    }

    public record RoomResponse(String name, double length, double width, double height) {
        static RoomResponse from(RoomDimension room) {
            return new RoomResponse(room.name(), room.length(), room.width(), room.height());
        }
    }

    public record AccessResponse(double mainDoorWidth, double mainDoorHeight, int floorLevel, boolean hasElevator) {
        static AccessResponse from(AccessSpecification access) {
            if (access == null) {
                return null;
            }
            return new AccessResponse(
                    access.mainDoorWidth(),
                    access.mainDoorHeight(),
                    access.floorLevel(),
                    access.hasElevator()
            );
        }
    }
}
