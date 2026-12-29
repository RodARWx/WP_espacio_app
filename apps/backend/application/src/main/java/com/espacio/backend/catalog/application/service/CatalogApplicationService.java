package com.espacio.backend.catalog.application.service;

import com.espacio.backend.catalog.application.port.in.EvaluateSpaceFitUseCase;
import com.espacio.backend.catalog.application.port.in.GetPublicPropertyUseCase;
import com.espacio.backend.catalog.application.port.in.ManagePropertyUseCase;
import com.espacio.backend.catalog.application.port.in.PublishPropertyUseCase;
import com.espacio.backend.catalog.application.port.out.PropertyRepositoryPort;
import com.espacio.backend.catalog.domain.DomainInvariantException;
import com.espacio.backend.catalog.domain.Property;
import com.espacio.backend.catalog.domain.PropertyStatus;
import com.espacio.backend.catalog.domain.SpaceFitEvaluation;
import com.espacio.backend.shared.application.port.out.DomainAuditLogPort;
import com.espacio.backend.shared.domain.AuditMetadata;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;

public final class CatalogApplicationService implements
        PublishPropertyUseCase,
        EvaluateSpaceFitUseCase,
        ManagePropertyUseCase,
        GetPublicPropertyUseCase {

    private final PropertyRepositoryPort propertyRepositoryPort;
    private final DomainAuditLogPort domainAuditLogPort;

    public CatalogApplicationService(PropertyRepositoryPort propertyRepositoryPort) {
        this(propertyRepositoryPort, null);
    }

    public CatalogApplicationService(
            PropertyRepositoryPort propertyRepositoryPort,
            DomainAuditLogPort domainAuditLogPort
    ) {
        this.propertyRepositoryPort = Objects.requireNonNull(propertyRepositoryPort, "propertyRepositoryPort is required");
        this.domainAuditLogPort = domainAuditLogPort;
    }

    @Override
    public Property createProperty(CreatePropertyCommand command) {
        Objects.requireNonNull(command, "command is required");
        UUID propertyId = UUID.randomUUID();
        Property property = new Property(
                propertyId,
                command.landlordId(),
                command.title(),
                command.zone(),
                command.propertyKind(),
                command.monthlyRentCents(),
                command.rooms(),
                command.accessSpecification(),
                PropertyStatus.DRAFT,
                AuditMetadata.create(command.landlordId())
        );
        Property saved = propertyRepositoryPort.save(property);
        recordAudit(saved.propertyId().toString(), "PROPERTY_CREATED", command.landlordId(), Map.of("title", saved.title()));
        return saved;
    }

    @Override
    public Property getProperty(UUID propertyId) {
        return loadOrThrow(propertyId);
    }

    @Override
    public List<Property> listProperties() {
        return propertyRepositoryPort.findAllActive();
    }

    @Override
    public Property updateProperty(UpdatePropertyCommand command) {
        Objects.requireNonNull(command, "command is required");
        Property property = loadOrThrow(command.propertyId());
        property.updateDetails(
                command.title(),
                command.zone(),
                command.propertyKind(),
                command.monthlyRentCents(),
                command.rooms(),
                command.accessSpecification(),
                command.actorId()
        );
        Property saved = propertyRepositoryPort.save(property);
        recordAudit(saved.propertyId().toString(), "PROPERTY_UPDATED", command.actorId(), Map.of("title", saved.title()));
        return saved;
    }

    @Override
    public Property softDeleteProperty(UUID propertyId, String actorId) {
        Property property = loadOrThrow(propertyId);
        property.softDelete(actorId);
        Property saved = propertyRepositoryPort.save(property);
        recordAudit(saved.propertyId().toString(), "PROPERTY_SOFT_DELETED", actorId, Map.of("status", saved.status().name()));
        return saved;
    }

    @Override
    public Property publishProperty(UUID propertyId) {
        Property property = loadOrThrow(propertyId);
        property.publish();
        Property saved = propertyRepositoryPort.save(property);
        recordAudit(saved.propertyId().toString(), "PROPERTY_PUBLISHED", saved.landlordId(), Map.of("status", saved.status().name()));
        return saved;
    }

    @Override
    public SpaceFitEvaluation.Result evaluateSpaceFit(
            UUID propertyId,
            String targetRoomName,
            double circulationFactor,
            List<SpaceFitEvaluation.SpaceFitItem> items
    ) {
        Property property = loadOrThrow(propertyId);
        return SpaceFitEvaluation.evaluate(property, targetRoomName, circulationFactor, items);
    }

    @Override
    public List<Property> listPublicProperties() {
        return propertyRepositoryPort.findAllActive().stream()
                .filter(p -> !p.isDeleted() && p.status() == PropertyStatus.AVAILABLE)
                .toList();
    }

    @Override
    public Property getPublicProperty(String publicCode) {
        if (publicCode == null || publicCode.isBlank()) {
            throw new DomainInvariantException("PROPERTY_NOT_FOUND", "Property not found: " + publicCode);
        }
        Property property = propertyRepositoryPort.findByPublicCode(publicCode.trim())
                .orElseThrow(() -> new DomainInvariantException(
                        "PROPERTY_NOT_FOUND",
                        "Property not found: " + publicCode
                ));

        if (property.isDeleted() || property.status() == PropertyStatus.DELETED) {
            throw new DomainInvariantException(
                    "PROPERTY_DELETED",
                    "Property has been logically deleted: " + property.propertyId()
            );
        }
        if (property.status() != PropertyStatus.AVAILABLE) {
            // DRAFT / RENTED / ARCHIVED are not publicly visible.
            throw new DomainInvariantException(
                    "PROPERTY_NOT_FOUND",
                    "Property not found: " + publicCode
            );
        }
        return property;
    }

    private Property loadOrThrow(UUID propertyId) {
        return propertyRepositoryPort.findById(propertyId)
                .filter(p -> !p.isDeleted())
                .orElseThrow(() -> new DomainInvariantException(
                        "PROPERTY_NOT_FOUND",
                        "Property not found: " + propertyId
                ));
    }

    private void recordAudit(String aggregateId, String eventType, String actorId, Map<String, Object> metadata) {
        if (domainAuditLogPort != null) {
            domainAuditLogPort.append("Property", aggregateId, eventType, actorId, metadata);
        }
    }
}
