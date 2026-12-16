package com.espacio.backend.catalog.application.port.out;

import com.espacio.backend.catalog.domain.Property;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

/**
 * Outbound persistence port for Property aggregate.
 * Physical DELETE is prohibited; soft-delete is performed via Property.softDelete and save().
 */
public interface PropertyRepositoryPort {
    Optional<Property> findById(UUID propertyId);
    List<Property> findAllActive();
    Property save(Property property);

    /**
     * Looks up a property by public QR code (case-insensitive) or by property UUID string.
     * Implementations may include non-active records; callers must enforce visibility rules.
     */
    Optional<Property> findByPublicCode(String publicCode);
}
