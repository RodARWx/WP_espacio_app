package com.espacio.backend.catalog.application.port.out;

import com.espacio.backend.catalog.domain.Property;
import java.util.Optional;
import java.util.UUID;

public interface PropertyRepositoryPort {
    Optional<Property> findById(UUID propertyId);
    Property save(Property property);
}
