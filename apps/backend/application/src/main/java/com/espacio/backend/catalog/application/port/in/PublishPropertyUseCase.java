package com.espacio.backend.catalog.application.port.in;

import com.espacio.backend.catalog.domain.Property;
import java.util.UUID;

public interface PublishPropertyUseCase {
    Property publishProperty(UUID propertyId);
}
