package com.espacio.backend.catalog.application;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.espacio.backend.catalog.application.port.in.EvaluateSpaceFitUseCase;
import com.espacio.backend.catalog.application.port.in.PublishPropertyUseCase;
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

class CatalogPortsTest {

    private FakePropertyRepositoryAdapter repositoryPort;
    private PublishPropertyUseCase publishUseCase;
    private EvaluateSpaceFitUseCase spaceFitUseCase;

    @BeforeEach
    void setUp() {
        repositoryPort = new FakePropertyRepositoryAdapter();
        CatalogApplicationService service = new CatalogApplicationService(repositoryPort);
        publishUseCase = service;
        spaceFitUseCase = service;
    }

    @Test
    void publishPropertyPortTransitionsCompleteDraftToAvailable() {
        UUID id = UUID.randomUUID();
        Property draft = new Property(
                id,
                "landlord-1",
                "Commercial Salon Space - La Carolina",
                List.of(new RoomDimension("Main Salon", 9.2, 6.5, 2.85)),
                new AccessSpecification(1.2, 2.25, 1, false),
                PropertyStatus.DRAFT
        );
        repositoryPort.save(draft);

        Property published = publishUseCase.publishProperty(id);

        assertEquals(PropertyStatus.AVAILABLE, published.status());
        assertTrue(repositoryPort.findById(id).isPresent());
    }

    @Test
    void publishPropertyPortRejectsIncompleteSpatialSheetUnderInv01() {
        UUID id = UUID.randomUUID();
        Property incomplete = new Property(
                id,
                "landlord-1",
                "Incomplete Draft",
                List.of(),
                new AccessSpecification(0.0, 2.1, 0, false),
                PropertyStatus.DRAFT
        );
        repositoryPort.save(incomplete);

        DomainInvariantException ex = assertThrows(
                DomainInvariantException.class,
                () -> publishUseCase.publishProperty(id)
        );
        assertEquals("INV_01_SPATIAL_INCOMPLETE", ex.errorCode());
    }

    @Test
    void evaluateSpaceFitPortDetectsDoorWidthBottleneckUnderInv02() {
        UUID id = UUID.randomUUID();
        Property property = new Property(
                id,
                "landlord-1",
                "Compact Studio",
                List.of(new RoomDimension("Main Salon", 9.2, 6.5, 2.85)),
                new AccessSpecification(0.80, 2.25, 1, false),
                PropertyStatus.AVAILABLE
        );
        repositoryPort.save(property);

        SpaceFitEvaluation.Result result = spaceFitUseCase.evaluateSpaceFit(
                id,
                "Main Salon",
                1.3,
                List.of(new SpaceFitEvaluation.SpaceFitItem("Sterilizer Cabinet", 0.90, 0.90, 1.80, 1))
        );

        assertEquals(SpaceFitEvaluation.Verdict.NO_FIT, result.verdict());
        assertEquals(1, result.bottlenecks().size());
        assertEquals(SpaceFitEvaluation.ConstraintType.DOOR_WIDTH, result.bottlenecks().get(0).constraint());
    }

    private static final class FakePropertyRepositoryAdapter implements PropertyRepositoryPort {
        private final Map<UUID, Property> store = new HashMap<>();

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
