package com.espacio.backend.catalog.application;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.espacio.backend.catalog.application.port.out.PropertyRepositoryPort;
import com.espacio.backend.catalog.application.service.CatalogApplicationService;
import com.espacio.backend.catalog.domain.AccessSpecification;
import com.espacio.backend.catalog.domain.DomainInvariantException;
import com.espacio.backend.catalog.domain.Property;
import com.espacio.backend.catalog.domain.PropertyStatus;
import com.espacio.backend.catalog.domain.RoomDimension;
import com.espacio.backend.catalog.domain.SpaceFitEvaluation;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

class CatalogDomainRulesTest {

    private FakePropertyRepositoryAdapter repositoryPort;
    private CatalogApplicationService service;

    @BeforeEach
    void setUp() {
        repositoryPort = new FakePropertyRepositoryAdapter();
        service = new CatalogApplicationService(repositoryPort);
    }

    @Test
    void publishSucceedsWhenDraftHasValidRoomAndAccess() {
        UUID id = UUID.randomUUID();
        repositoryPort.save(new Property(
                id,
                "landlord-1",
                "Salon",
                List.of(new RoomDimension("Main", 5.0, 4.0, 3.0)),
                new AccessSpecification(1.0, 2.1, 0, true),
                PropertyStatus.DRAFT
        ));

        Property published = service.publishProperty(id);

        assertEquals(PropertyStatus.AVAILABLE, published.status());
    }

    @Test
    void publishFailsWithInv01WhenSpatialSheetIsIncomplete() {
        UUID id = UUID.randomUUID();
        repositoryPort.save(new Property(
                id,
                "landlord-1",
                "Incomplete",
                List.of(),
                new AccessSpecification(0.0, 2.1, 0, false),
                PropertyStatus.DRAFT
        ));

        DomainInvariantException ex = assertThrows(DomainInvariantException.class, () -> service.publishProperty(id));
        assertEquals("INV_01_SPATIAL_INCOMPLETE", ex.errorCode());
    }

    @Test
    void spaceFitFailsWith422WhenAccessSpecificationIsNull() {
        UUID id = UUID.randomUUID();
        repositoryPort.save(new Property(
                id,
                "landlord-1",
                "No Access",
                "Quito Norte",
                "COMMERCIAL_RETAIL",
                100_000L,
                List.of(new RoomDimension("Main", 5.0, 4.0, 3.0)),
                null,
                PropertyStatus.AVAILABLE,
                null
        ));

        DomainInvariantException ex = assertThrows(DomainInvariantException.class, () ->
                service.evaluateSpaceFit(
                        id,
                        "Main",
                        1.3,
                        List.of(new SpaceFitEvaluation.SpaceFitItem("Desk", 1.2, 0.8, 0.75, 1))
                )
        );

        assertEquals("INV_02_ACCESS_INCOMPLETE", ex.errorCode());
    }

    @Test
    void updateDetailsRejectsBlankTitle() {
        Property property = availableProperty();

        DomainInvariantException ex = assertThrows(DomainInvariantException.class, () ->
                property.updateDetails("   ", null, null, null, null, null, "actor-1")
        );

        assertEquals("PROPERTY_TITLE_INVALID", ex.errorCode());
    }

    @Test
    void updateDetailsRejectsNonPositiveRent() {
        Property property = availableProperty();

        DomainInvariantException ex = assertThrows(DomainInvariantException.class, () ->
                property.updateDetails(null, null, null, 0L, null, null, "actor-1")
        );

        assertEquals("PROPERTY_RENT_INVALID", ex.errorCode());
    }

    @Test
    void updateDetailsAllowsRoomsAndAccessUpdateOnAvailableProperty() {
        UUID id = UUID.randomUUID();
        repositoryPort.save(availableProperty(id));

        Property updated = service.updateProperty(new com.espacio.backend.catalog.application.port.in.ManagePropertyUseCase.UpdatePropertyCommand(
                id,
                "Updated title",
                "Quito Sur",
                "OFFICE",
                250_000L,
                List.of(new RoomDimension("Room A", 6.0, 5.0, 3.0)),
                new AccessSpecification(1.2, 2.2, 1, false),
                "owner-1"
        ));

        assertEquals("Updated title", updated.title());
        assertEquals("Quito Sur", updated.zone());
        assertEquals("OFFICE", updated.propertyKind());
        assertEquals(250_000L, updated.monthlyRentCents());
        assertEquals(1, updated.rooms().size());
        assertEquals("Room A", updated.rooms().get(0).name());
        assertNotNull(updated.accessSpecification());
        assertEquals(1.2, updated.accessSpecification().mainDoorWidth());
    }

    @Test
    void updateDetailsRejectsAvailablePropertyWhenUpdatedSpatialDataBreaksInv01() {
        Property property = availableProperty();

        DomainInvariantException ex = assertThrows(DomainInvariantException.class, () ->
                property.updateDetails(
                        null,
                        null,
                        null,
                        null,
                        List.of(),
                        new AccessSpecification(1.0, 2.1, 0, true),
                        "actor-1"
                )
        );

        assertEquals("INV_01_SPATIAL_INCOMPLETE", ex.errorCode());
    }

    @Test
    void getPublicPropertyReturnsOnlyAvailableProperties() {
        UUID availableId = UUID.randomUUID();
        repositoryPort.save(availableProperty(availableId));

        Property publicProperty = service.getPublicProperty(Property.derivePublicCode(availableId));
        assertEquals(availableId, publicProperty.propertyId());

        UUID draftId = UUID.randomUUID();
        repositoryPort.save(new Property(
                draftId,
                "landlord-1",
                "Draft",
                List.of(new RoomDimension("Main", 5.0, 4.0, 3.0)),
                new AccessSpecification(1.0, 2.1, 0, true),
                PropertyStatus.DRAFT
        ));

        DomainInvariantException draftEx = assertThrows(DomainInvariantException.class, () ->
                service.getPublicProperty(Property.derivePublicCode(draftId)));
        assertEquals("PROPERTY_NOT_FOUND", draftEx.errorCode());

        DomainInvariantException unknownEx = assertThrows(DomainInvariantException.class, () ->
                service.getPublicProperty("ESP-UNKNOWN"));
        assertEquals("PROPERTY_NOT_FOUND", unknownEx.errorCode());
    }

    @Test
    void getPublicPropertyRejectsDeletedProperty() {
        UUID id = UUID.randomUUID();
        Property property = availableProperty(id);
        property.softDelete("admin");
        repositoryPort.save(property);

        DomainInvariantException ex = assertThrows(DomainInvariantException.class, () ->
                service.getPublicProperty(Property.derivePublicCode(id)));
        assertEquals("PROPERTY_DELETED", ex.errorCode());
    }

    @Test
    void softDeleteIsIdempotentAndDeletedPropertyBecomesInaccessible() {
        UUID id = UUID.randomUUID();
        repositoryPort.save(availableProperty(id));

        Property deleted = service.softDeleteProperty(id, "admin-1");
        assertTrue(deleted.isDeleted());
        assertEquals(PropertyStatus.DELETED, deleted.status());
        assertNotNull(deleted.audit().deletedAt());

        // Domain-level idempotence: calling softDelete again does not throw.
        deleted.softDelete("admin-2");
        assertEquals(PropertyStatus.DELETED, deleted.status());

        DomainInvariantException deletedEx = assertThrows(DomainInvariantException.class, () ->
                deleted.updateDetails(null, null, null, null, null, null, "actor-after-delete")
        );
        assertEquals("PROPERTY_DELETED", deletedEx.errorCode()); // mapped to HTTP 410 by GlobalExceptionHandler
        assertFalse(repositoryPort.findById(id).isPresent());
    }

    private static Property availableProperty() {
        return availableProperty(UUID.randomUUID());
    }

    private static Property availableProperty(UUID id) {
        return new Property(
                id,
                "landlord-1",
                "Available Property",
                "Quito Norte",
                "COMMERCIAL_RETAIL",
                100_000L,
                List.of(new RoomDimension("Main", 5.0, 4.0, 3.0)),
                new AccessSpecification(1.0, 2.1, 0, true),
                PropertyStatus.AVAILABLE,
                null
        );
    }

    private static final class FakePropertyRepositoryAdapter implements PropertyRepositoryPort {
        private final Map<UUID, Property> store = new HashMap<>();

        @Override
        public Optional<Property> findById(UUID propertyId) {
            return Optional.ofNullable(store.get(propertyId)).filter(p -> !p.isDeleted());
        }

        @Override
        public List<Property> findAllActive() {
            return store.values().stream().filter(p -> !p.isDeleted()).toList();
        }

        @Override
        public Property save(Property property) {
            store.put(property.propertyId(), property);
            return property;
        }

        @Override
        public Optional<Property> findByPublicCode(String publicCode) {
            if (publicCode == null || publicCode.isBlank()) {
                return Optional.empty();
            }
            String normalized = publicCode.trim();
            try {
                return Optional.ofNullable(store.get(UUID.fromString(normalized)));
            } catch (IllegalArgumentException ignored) {
                // resolve by public code
            }
            String upper = normalized.toUpperCase();
            return store.values().stream()
                    .filter(p -> p.publicCode().equalsIgnoreCase(upper)
                            || p.propertyId().toString().equalsIgnoreCase(normalized))
                    .findFirst();
        }
    }
}
