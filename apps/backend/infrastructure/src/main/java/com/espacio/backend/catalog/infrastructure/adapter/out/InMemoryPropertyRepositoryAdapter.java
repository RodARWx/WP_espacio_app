package com.espacio.backend.catalog.infrastructure.adapter.out;

import com.espacio.backend.catalog.application.port.out.PropertyRepositoryPort;
import com.espacio.backend.catalog.domain.Property;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import org.springframework.stereotype.Repository;

@Repository
public class InMemoryPropertyRepositoryAdapter implements PropertyRepositoryPort {

    private final Map<UUID, Property> store = new ConcurrentHashMap<>();

    @Override
    public Optional<Property> findById(UUID propertyId) {
        return Optional.ofNullable(store.get(propertyId));
    }

    @Override
    public Property save(Property property) {
        store.put(property.propertyId(), property);
        return property;
    }
}
