package com.espacio.backend.catalog.infrastructure.adapter.out;

import com.espacio.backend.catalog.application.port.out.PropertyRepositoryPort;
import com.espacio.backend.catalog.domain.AccessSpecification;
import com.espacio.backend.catalog.domain.Property;
import com.espacio.backend.catalog.domain.PropertyStatus;
import com.espacio.backend.catalog.domain.RoomDimension;
import com.espacio.backend.shared.domain.AuditMetadata;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import org.springframework.stereotype.Repository;

/**
 * Outbound Property repository adapter.
 * Physical DELETE is prohibited; soft-deleted records remain in storage with DELETED status and deletedAt timestamp.
 */
@Repository
public class InMemoryPropertyRepositoryAdapter implements PropertyRepositoryPort {

    private final Map<UUID, Property> store = new ConcurrentHashMap<>();

    public InMemoryPropertyRepositoryAdapter() {
        UUID demoId = UUID.fromString("11111111-1111-4111-8111-111111111111");
        store.put(demoId, new Property(
                demoId,
                "landlord-demo-01",
                "Local Comercial La Carolina 120m2",
                "La Carolina, Quito",
                "COMMERCIAL_RETAIL",
                145_000L,
                List.of(new RoomDimension("Main Hall", 12.0, 10.0, 3.2)),
                new AccessSpecification(1.4, 2.3, 0, true),
                PropertyStatus.AVAILABLE,
                AuditMetadata.create("landlord-demo-01")
        ));
    }

    @Override
    public Optional<Property> findById(UUID propertyId) {
        return Optional.ofNullable(store.get(propertyId))
                .filter(p -> !p.isDeleted());
    }

    @Override
    public List<Property> findAllActive() {
        return store.values().stream()
                .filter(p -> !p.isDeleted())
                .toList();
    }

    @Override
    public Property save(Property property) {
        store.put(property.propertyId(), property);
        return property;
    }
}
