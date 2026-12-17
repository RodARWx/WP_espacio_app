package com.espacio.backend.scheduling.application;

import static org.junit.jupiter.api.Assertions.*;

import com.espacio.backend.catalog.application.port.out.PropertyRepositoryPort;
import com.espacio.backend.catalog.domain.AccessSpecification;
import com.espacio.backend.catalog.domain.DomainInvariantException;
import com.espacio.backend.catalog.domain.Property;
import com.espacio.backend.catalog.domain.PropertyStatus;
import com.espacio.backend.catalog.domain.RoomDimension;
import com.espacio.backend.scheduling.application.port.out.TimeSlotRepositoryPort;
import com.espacio.backend.scheduling.application.port.out.VisitLockPort;
import com.espacio.backend.scheduling.application.port.out.VisitRequestRepositoryPort;
import com.espacio.backend.scheduling.application.service.SchedulingApplicationService;
import com.espacio.backend.scheduling.domain.TimeSlot;
import com.espacio.backend.scheduling.domain.TimeSlotStatus;
import com.espacio.backend.scheduling.domain.VisitRequest;
import com.espacio.backend.scheduling.domain.VisitStatus;
import com.espacio.backend.shared.application.port.out.DomainAuditLogPort;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

class SchedulingDomainRulesTest {

    private InMemoryPropertyRepository propertyRepository;
    private InMemoryTimeSlotRepository timeSlotRepository;
    private InMemoryVisitRequestRepository visitRequestRepository;
    private FakeVisitLockPort visitLockPort;
    private SchedulingApplicationService service;

    @BeforeEach
    void setUp() {
        propertyRepository = new InMemoryPropertyRepository();
        timeSlotRepository = new InMemoryTimeSlotRepository();
        visitRequestRepository = new InMemoryVisitRequestRepository();
        visitLockPort = new FakeVisitLockPort();
        service = new SchedulingApplicationService(
                timeSlotRepository,
                visitRequestRepository,
                visitLockPort,
                propertyRepository,
                (DomainAuditLogPort) null
        );
    }

    @Test
    void scheduleVisit_rejectsPastStartDate() {
        Property property = availableProperty(UUID.randomUUID());
        propertyRepository.save(property);

        DomainInvariantException ex = assertThrows(DomainInvariantException.class, () ->
                service.scheduleVisit(new SchedulingApplicationService.ScheduleVisitCommand(
                        property.propertyId(),
                        UUID.randomUUID().toString(),
                        "Ana",
                        Instant.now().minusSeconds(3600),
                        Instant.now().plusSeconds(3600),
                        "note"
                )));

        assertEquals("VISIT_PAST_DATE_INVALID", ex.errorCode());
    }

    @Test
    void createTimeSlot_rejectsPastDate() {
        Property property = availableProperty(UUID.randomUUID());
        propertyRepository.save(property);

        DomainInvariantException ex = assertThrows(DomainInvariantException.class, () ->
                service.createTimeSlot(property.propertyId(), LocalDate.now(ZoneOffset.UTC).minusDays(1), "1000-1030"));

        assertEquals("TIME_SLOT_PAST_DATE_INVALID", ex.errorCode());
    }

    @Test
    void createTimeSlot_rejectsDuplicateForSamePropertyDateAndSlot() {
        Property property = availableProperty(UUID.randomUUID());
        propertyRepository.save(property);
        LocalDate date = LocalDate.now(ZoneOffset.UTC).plusDays(2);

        service.createTimeSlot(property.propertyId(), date, "1000-1030");

        DomainInvariantException ex = assertThrows(DomainInvariantException.class, () ->
                service.createTimeSlot(property.propertyId(), date, "1000-1030"));

        assertEquals("TIME_SLOT_DUPLICATE", ex.errorCode());
    }

    @Test
    void createTimeSlot_rejectsMissingOrDeletedProperty() {
        UUID missingId = UUID.randomUUID();
        DomainInvariantException missing = assertThrows(DomainInvariantException.class, () ->
                service.createTimeSlot(missingId, LocalDate.now(ZoneOffset.UTC).plusDays(1), "1000-1030"));
        assertEquals("PROPERTY_NOT_FOUND", missing.errorCode());

        Property property = availableProperty(UUID.randomUUID());
        propertyRepository.save(property);
        property.softDelete("admin");
        propertyRepository.save(property);

        DomainInvariantException deleted = assertThrows(DomainInvariantException.class, () ->
                service.createTimeSlot(property.propertyId(), LocalDate.now(ZoneOffset.UTC).plusDays(1), "1000-1030"));
        assertEquals("PROPERTY_NOT_FOUND", deleted.errorCode());
    }

    @Test
    void createTimeSlot_rejectsInvalidFormatWithoutSilentFallback() {
        Property property = availableProperty(UUID.randomUUID());
        propertyRepository.save(property);
        LocalDate date = LocalDate.now(ZoneOffset.UTC).plusDays(1);

        DomainInvariantException badFormat = assertThrows(DomainInvariantException.class, () ->
                service.createTimeSlot(property.propertyId(), date, "10:00-10:30"));
        assertEquals("TIME_SLOT_FORMAT_INVALID", badFormat.errorCode());

        DomainInvariantException badRange = assertThrows(DomainInvariantException.class, () ->
                service.createTimeSlot(property.propertyId(), date, "1030-1000"));
        assertEquals("TIME_SLOT_RANGE_INVALID", badRange.errorCode());

        // Ensure nothing was persisted as a fallback slot.
        assertTrue(timeSlotRepository.findByPropertyId(property.propertyId()).isEmpty());
    }

    @Test
    void acquireLockAndCreateVisit_rejectsMissingTenantId() {
        Property property = availableProperty(UUID.randomUUID());
        propertyRepository.save(property);
        TimeSlot slot = timeSlotRepository.save(new TimeSlot(
                UUID.randomUUID(), property.propertyId(), LocalDate.now(ZoneOffset.UTC).plusDays(3),
                "0900-0930", TimeSlotStatus.AVAILABLE));

        DomainInvariantException ex = assertThrows(DomainInvariantException.class, () ->
                service.acquireLockAndCreateVisit(slot.timeSlotId(), null));

        assertEquals("TENANT_ID_REQUIRED", ex.errorCode());
    }

    @Test
    void acquireLockAndCreateVisit_returnsConflictWhenRedisLockIsHeld() {
        Property property = availableProperty(UUID.randomUUID());
        propertyRepository.save(property);
        TimeSlot slot = timeSlotRepository.save(new TimeSlot(
                UUID.randomUUID(), property.propertyId(), LocalDate.now(ZoneOffset.UTC).plusDays(3),
                "1400-1430", TimeSlotStatus.AVAILABLE));
        visitLockPort.forceFailAcquire = true;

        DomainInvariantException ex = assertThrows(DomainInvariantException.class, () ->
                service.acquireLockAndCreateVisit(slot.timeSlotId(), UUID.randomUUID()));

        assertEquals("INV_03_SLOT_LOCKED", ex.errorCode());
        // Slot should remain available when lock could not be acquired.
        TimeSlot stored = timeSlotRepository.findById(slot.timeSlotId()).orElseThrow();
        assertEquals(TimeSlotStatus.AVAILABLE, stored.status());
    }

    @Test
    void acquireLockAndCreateVisit_marksSlotLockedAndCreatesPendingVisit() {
        Property property = availableProperty(UUID.randomUUID());
        propertyRepository.save(property);
        TimeSlot slot = timeSlotRepository.save(new TimeSlot(
                UUID.randomUUID(), property.propertyId(), LocalDate.now(ZoneOffset.UTC).plusDays(4),
                "1100-1130", TimeSlotStatus.AVAILABLE));
        UUID tenantId = UUID.randomUUID();

        VisitRequest visit = service.acquireLockAndCreateVisit(slot.timeSlotId(), tenantId);

        assertEquals(VisitStatus.PENDING_PAYMENT, visit.status());
        assertEquals(tenantId.toString(), visit.tenantId());
        assertNotNull(visit.lockKey());
        assertEquals(TimeSlotStatus.LOCKED, timeSlotRepository.findById(slot.timeSlotId()).orElseThrow().status());
    }

    @Test
    void updateVisit_rejectsInvalidStateTransition() {
        Property property = availableProperty(UUID.randomUUID());
        propertyRepository.save(property);
        VisitRequest visit = service.scheduleVisit(new SchedulingApplicationService.ScheduleVisitCommand(
                property.propertyId(),
                UUID.randomUUID().toString(),
                "Luis",
                Instant.now().plusSeconds(7200),
                Instant.now().plusSeconds(9000),
                null
        ));
        // Move to CONFIRMED then CANCELLED (terminal)
        service.updateVisit(new SchedulingApplicationService.UpdateVisitCommand(
                visit.visitId(), null, null, VisitStatus.CONFIRMED, "actor"));
        service.updateVisit(new SchedulingApplicationService.UpdateVisitCommand(
                visit.visitId(), null, null, VisitStatus.CANCELLED_BY_TENANT, "actor"));

        DomainInvariantException ex = assertThrows(DomainInvariantException.class, () ->
                service.updateVisit(new SchedulingApplicationService.UpdateVisitCommand(
                        visit.visitId(), null, null, VisitStatus.CONFIRMED, "actor")));

        assertEquals("VISIT_STATUS_TRANSITION_INVALID", ex.errorCode());
    }

    @Test
    void updateVisit_rejectsBackwardTransitionFromConfirmed() {
        Property property = availableProperty(UUID.randomUUID());
        propertyRepository.save(property);
        VisitRequest visit = service.scheduleVisit(new SchedulingApplicationService.ScheduleVisitCommand(
                property.propertyId(),
                UUID.randomUUID().toString(),
                "Maria",
                Instant.now().plusSeconds(7200),
                Instant.now().plusSeconds(9000),
                null
        ));
        service.updateVisit(new SchedulingApplicationService.UpdateVisitCommand(
                visit.visitId(), null, null, VisitStatus.CONFIRMED, "actor"));

        DomainInvariantException ex = assertThrows(DomainInvariantException.class, () ->
                service.updateVisit(new SchedulingApplicationService.UpdateVisitCommand(
                        visit.visitId(), null, null, VisitStatus.REQUESTED, "actor")));

        assertEquals("VISIT_STATUS_TRANSITION_INVALID", ex.errorCode());
    }

    @Test
    void softDelete_marksVisitDeleted_andSubsequentAccessIsRejected() {
        Property property = availableProperty(UUID.randomUUID());
        propertyRepository.save(property);
        VisitRequest visit = service.scheduleVisit(new SchedulingApplicationService.ScheduleVisitCommand(
                property.propertyId(),
                UUID.randomUUID().toString(),
                "Sofia",
                Instant.now().plusSeconds(7200),
                Instant.now().plusSeconds(9000),
                null
        ));

        VisitRequest deleted = service.softDeleteVisit(visit.visitId(), "admin");
        assertEquals(VisitStatus.DELETED, deleted.status());
        assertTrue(deleted.isDeleted());

        // Deleted visit access is rejected with VISIT_DELETED (mapped to HTTP 410).
        DomainInvariantException ex = assertThrows(DomainInvariantException.class, () ->
                service.getVisit(visit.visitId()));
        assertEquals("VISIT_DELETED", ex.errorCode());
    }

    private static Property availableProperty(UUID propertyId) {
        return new Property(
                propertyId,
                "landlord-1",
                "Local Norte",
                "Quito Norte",
                "COMMERCIAL_RETAIL",
                120000L,
                List.of(new RoomDimension("Main", 6.0, 5.0, 3.0)),
                new AccessSpecification(1.2, 2.2, 0, true),
                PropertyStatus.AVAILABLE,
                null
        );
    }

    // --- Test doubles (application-layer only) ---

    private static final class InMemoryPropertyRepository implements PropertyRepositoryPort {
        private final Map<UUID, Property> store = new ConcurrentHashMap<>();

        @Override
        public Property save(Property property) {
            store.put(property.propertyId(), property);
            return property;
        }

        @Override
        public Optional<Property> findById(UUID propertyId) {
            return Optional.ofNullable(store.get(propertyId));
        }

        @Override
        public List<Property> findAllActive() {
            return store.values().stream().filter(p -> !p.isDeleted()).toList();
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

    private static final class InMemoryTimeSlotRepository implements TimeSlotRepositoryPort {
        private final Map<UUID, TimeSlot> store = new ConcurrentHashMap<>();

        @Override
        public TimeSlot save(TimeSlot timeSlot) {
            store.put(timeSlot.timeSlotId(), timeSlot);
            return timeSlot;
        }

        @Override
        public List<TimeSlot> findByPropertyId(UUID propertyId) {
            return store.values().stream()
                    .filter(s -> s.propertyId().equals(propertyId))
                    .sorted(Comparator.comparing(TimeSlot::date).thenComparing(TimeSlot::slot))
                    .toList();
        }

        @Override
        public Optional<TimeSlot> findById(UUID timeSlotId) {
            return Optional.ofNullable(store.get(timeSlotId));
        }
    }

    private static final class InMemoryVisitRequestRepository implements VisitRequestRepositoryPort {
        private final Map<UUID, VisitRequest> store = new ConcurrentHashMap<>();

        @Override
        public Optional<VisitRequest> findById(UUID visitId) {
            return Optional.ofNullable(store.get(visitId));
        }

        @Override
        public List<VisitRequest> findAllActive() {
            return store.values().stream().filter(v -> !v.isDeleted()).toList();
        }

        @Override
        public List<VisitRequest> findByPropertyIdActive(UUID propertyId) {
            return store.values().stream()
                    .filter(v -> !v.isDeleted() && v.propertyId().equals(propertyId))
                    .toList();
        }

        @Override
        public VisitRequest save(VisitRequest visitRequest) {
            store.put(visitRequest.visitId(), visitRequest);
            return visitRequest;
        }
    }

    private static final class FakeVisitLockPort implements VisitLockPort {
        boolean forceFailAcquire = false;

        @Override
        public boolean tryAcquire(UUID propertyId, LocalDate date, String slot, String holderToken) {
            return !forceFailAcquire;
        }

        @Override
        public int lockTtlMinutes() {
            return 10;
        }

        @Override
        public long lockTtlSeconds() {
            return 600;
        }

        @Override
        public String buildLockKey(UUID propertyId, LocalDate date, String slot) {
            return "lock:timeslot:" + propertyId + ":" + date + ":" + slot;
        }
    }
}
