package com.espacio.backend.catalog.application.port.in;

import com.espacio.backend.catalog.domain.AccessSpecification;
import com.espacio.backend.catalog.domain.Property;
import com.espacio.backend.catalog.domain.RoomDimension;
import java.util.List;
import java.util.UUID;

public interface ManagePropertyUseCase {

    record CreatePropertyCommand(
            String landlordId,
            String title,
            String zone,
            String propertyKind,
            long monthlyRentCents,
            List<RoomDimension> rooms,
            AccessSpecification accessSpecification
    ) {}

    record UpdatePropertyCommand(
            UUID propertyId,
            String title,
            String zone,
            String propertyKind,
            Long monthlyRentCents,
            List<RoomDimension> rooms,
            AccessSpecification accessSpecification,
            String actorId
    ) {}

    Property createProperty(CreatePropertyCommand command);

    Property getProperty(UUID propertyId);

    List<Property> listProperties();

    Property updateProperty(UpdatePropertyCommand command);

    Property softDeleteProperty(UUID propertyId, String actorId);
}
