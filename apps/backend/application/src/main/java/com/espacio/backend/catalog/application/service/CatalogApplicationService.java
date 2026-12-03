package com.espacio.backend.catalog.application.service;

import com.espacio.backend.catalog.application.port.in.EvaluateSpaceFitUseCase;
import com.espacio.backend.catalog.application.port.in.PublishPropertyUseCase;
import com.espacio.backend.catalog.application.port.out.PropertyRepositoryPort;
import com.espacio.backend.catalog.domain.DomainInvariantException;
import com.espacio.backend.catalog.domain.Property;
import com.espacio.backend.catalog.domain.SpaceFitEvaluation;
import java.util.List;
import java.util.Objects;
import java.util.UUID;

public final class CatalogApplicationService implements PublishPropertyUseCase, EvaluateSpaceFitUseCase {

    private final PropertyRepositoryPort propertyRepositoryPort;

    public CatalogApplicationService(PropertyRepositoryPort propertyRepositoryPort) {
        this.propertyRepositoryPort = Objects.requireNonNull(propertyRepositoryPort, "propertyRepositoryPort is required");
    }

    @Override
    public Property publishProperty(UUID propertyId) {
        Property property = loadOrThrow(propertyId);
        property.publish();
        return propertyRepositoryPort.save(property);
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

    private Property loadOrThrow(UUID propertyId) {
        return propertyRepositoryPort.findById(propertyId)
                .orElseThrow(() -> new DomainInvariantException(
                        "PROPERTY_NOT_FOUND",
                        "Property not found: " + propertyId
                ));
    }
}
