package com.espacio.backend.catalog.infrastructure.adapter.in.web;

import com.espacio.backend.catalog.application.port.in.ManagePropertyUseCase;
import com.espacio.backend.catalog.domain.AccessSpecification;
import com.espacio.backend.catalog.domain.Property;
import com.espacio.backend.catalog.domain.RoomDimension;
import com.espacio.backend.shared.domain.AuditMetadata;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Positive;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Live E2E CRUD + logical soft-delete endpoints for Properties (GPWP-112 / BE-21).
 */
@RestController
@RequestMapping("/api/v1/properties")
public class PropertyCrudController {

    private static final Logger log = LoggerFactory.getLogger(PropertyCrudController.class);

    private final ManagePropertyUseCase managePropertyUseCase;

    public PropertyCrudController(ManagePropertyUseCase managePropertyUseCase) {
        this.managePropertyUseCase = managePropertyUseCase;
    }

    @GetMapping
    public ResponseEntity<List<PropertyResponse>> listActive() {
        List<PropertyResponse> items = managePropertyUseCase.listProperties().stream()
                .map(PropertyResponse::from)
                .toList();
        return ResponseEntity.ok(items);
    }

    @GetMapping("/{propertyId}")
    public ResponseEntity<PropertyResponse> getById(@PathVariable UUID propertyId) {
        return ResponseEntity.ok(PropertyResponse.from(managePropertyUseCase.getProperty(propertyId)));
    }

    @PostMapping
    public ResponseEntity<PropertyResponse> create(
            @RequestHeader(value = "X-User-Id", required = false) String headerUserId,
            @Valid @RequestBody CreatePropertyRequest request
    ) {
        String actorId = resolveActor(headerUserId, request.landlordId());
        List<RoomDimension> rooms = request.rooms() == null || request.rooms().isEmpty()
                ? List.of(new RoomDimension("Main Hall", 8.0, 5.0, 3.0))
                : request.rooms().stream()
                        .map(r -> new RoomDimension(r.name(), r.length(), r.width(), r.height()))
                        .toList();
        AccessSpecification access = request.accessSpecification() == null
                ? new AccessSpecification(1.1, 2.2, 0, true)
                : new AccessSpecification(
                        request.accessSpecification().mainDoorWidth(),
                        request.accessSpecification().mainDoorHeight(),
                        request.accessSpecification().floorLevel(),
                        request.accessSpecification().hasElevator()
                );

        Property created = managePropertyUseCase.createProperty(
                new ManagePropertyUseCase.CreatePropertyCommand(
                        actorId,
                        request.title(),
                        request.zone(),
                        request.propertyKind(),
                        request.monthlyRentCents(),
                        rooms,
                        access
                )
        );
        log.info(
                "E2E_TX user_id={} action=PROPERTY_CREATED entity_type=Property entity_id={} status={}",
                created.audit().userId(),
                created.propertyId(),
                created.status()
        );
        return ResponseEntity.status(HttpStatus.CREATED).body(PropertyResponse.from(created));
    }

    @PutMapping("/{propertyId}")
    public ResponseEntity<PropertyResponse> update(
            @PathVariable UUID propertyId,
            @RequestHeader(value = "X-User-Id", required = false) String headerUserId,
            @Valid @RequestBody UpdatePropertyRequest request
    ) {
        String actorId = resolveActor(headerUserId, request.actorId());
        List<RoomDimension> rooms = request.rooms() == null
                ? null
                : request.rooms().stream()
                        .map(r -> new RoomDimension(r.name(), r.length(), r.width(), r.height()))
                        .toList();
        AccessSpecification access = request.accessSpecification() == null
                ? null
                : new AccessSpecification(
                        request.accessSpecification().mainDoorWidth(),
                        request.accessSpecification().mainDoorHeight(),
                        request.accessSpecification().floorLevel(),
                        request.accessSpecification().hasElevator()
                );
        Property updated = managePropertyUseCase.updateProperty(
                new ManagePropertyUseCase.UpdatePropertyCommand(
                        propertyId,
                        request.title(),
                        request.zone(),
                        request.propertyKind(),
                        request.monthlyRentCents(),
                        rooms,
                        access,
                        actorId
                )
        );
        log.info(
                "E2E_TX user_id={} action=PROPERTY_UPDATED entity_type=Property entity_id={} status={}",
                actorId,
                updated.propertyId(),
                updated.status()
        );
        return ResponseEntity.ok(PropertyResponse.from(updated));
    }

    @DeleteMapping("/{propertyId}")
    public ResponseEntity<PropertyResponse> softDelete(
            @PathVariable UUID propertyId,
            @RequestHeader(value = "X-User-Id", required = false) String headerUserId
    ) {
        String actorId = resolveActor(headerUserId, "system-actor");
        Property deleted = managePropertyUseCase.softDeleteProperty(propertyId, actorId);
        log.info(
                "E2E_TX user_id={} action=PROPERTY_SOFT_DELETED entity_type=Property entity_id={} status={} deleted_at={}",
                actorId,
                deleted.propertyId(),
                deleted.status(),
                deleted.audit().deletedAt()
        );
        return ResponseEntity.ok(PropertyResponse.from(deleted));
    }

    private static String resolveActor(String headerUserId, String fallback) {
        if (headerUserId != null && !headerUserId.isBlank()) {
            return headerUserId;
        }
        return (fallback == null || fallback.isBlank()) ? "anonymous-user" : fallback;
    }

    public record RoomPayload(
            @NotBlank String name,
            @Positive double length,
            @Positive double width,
            @Positive double height
    ) {}

    public record AccessPayload(
            @Positive double mainDoorWidth,
            @Positive double mainDoorHeight,
            int floorLevel,
            boolean hasElevator
    ) {}

    public record CreatePropertyRequest(
            String landlordId,
            @NotBlank String title,
            String zone,
            String propertyKind,
            @Positive long monthlyRentCents,
            List<@Valid RoomPayload> rooms,
            @Valid AccessPayload accessSpecification
    ) {}

    public record UpdatePropertyRequest(
            String actorId,
            String title,
            String zone,
            String propertyKind,
            Long monthlyRentCents,
            List<@Valid RoomPayload> rooms,
            @Valid AccessPayload accessSpecification
    ) {}

    public record AuditResponse(
            String userId,
            Instant createdAt,
            Instant updatedAt,
            String updatedBy,
            String recordStatus,
            Instant deletedAt
    ) {
        static AuditResponse from(AuditMetadata audit) {
            return new AuditResponse(
                    audit.userId(),
                    audit.createdAt(),
                    audit.updatedAt(),
                    audit.updatedBy(),
                    audit.status().name(),
                    audit.deletedAt()
            );
        }
    }

    public record PropertyResponse(
            UUID propertyId,
            String landlordId,
            String title,
            String zone,
            String propertyKind,
            long monthlyRentCents,
            String status,
            AuditResponse audit
    ) {
        static PropertyResponse from(Property property) {
            return new PropertyResponse(
                    property.propertyId(),
                    property.landlordId(),
                    property.title(),
                    property.zone(),
                    property.propertyKind(),
                    property.monthlyRentCents(),
                    property.status().name(),
                    AuditResponse.from(property.audit())
            );
        }
    }
}
