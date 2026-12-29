package com.espacio.backend.catalog.application.port.in;

import com.espacio.backend.catalog.domain.Property;
import java.util.List;

public interface GetPublicPropertyUseCase {

    /**
     * Returns all publicly visible (AVAILABLE, non-deleted) properties.
     */
    List<Property> listPublicProperties();

    /**
     * Returns a publicly visible property by public code or property UUID.
     * Only AVAILABLE, non-deleted properties are exposed; others are treated as not found/deleted.
     */
    Property getPublicProperty(String publicCode);
}
