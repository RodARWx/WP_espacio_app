package com.espacio.backend.scheduling.application.service;

import com.espacio.backend.catalog.application.port.out.PropertyRepositoryPort;
import com.espacio.backend.catalog.domain.DomainInvariantException;
import com.espacio.backend.scheduling.application.port.in.CreateTimeSlotUseCase;
import com.espacio.backend.scheduling.application.port.in.ListTimeSlotsUseCase;
import com.espacio.backend.scheduling.application.port.in.ManageVisitRequestUseCase;
import com.espacio.backend.scheduling.application.port.in.ScheduleVisitUseCase;
import com.espacio.backend.scheduling.application.port.out.TimeSlotRepositoryPort;
import com.espacio.backend.scheduling.application.port.out.VisitLockPort;
import com.espacio.backend.scheduling.application.port.out.VisitRequestRepositoryPort;
import com.espacio.backend.scheduling.domain.TimeSlot;
import com.espacio.backend.scheduling.domain.TimeSlotStatus;
import com.espacio.backend.scheduling.domain.VisitRequest;
import com.espacio.backend.scheduling.domain.VisitStatus;
import com.espacio.backend.shared.application.port.out.DomainAuditLogPort;
import com.espacio.backend.shared.domain.AuditMetadata;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZoneOffset;
import java.time.format.DateTimeFormatter;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;

public final class SchedulingApplicationService implements
        ManageVisitRequestUseCase,
        CreateTimeSlotUseCase,
        ListTimeSlotsUseCase,
        ScheduleVisitUseCase {

    private static final DateTimeFormatter SLOT_TIME_FMT = DateTimeFormatter.ofPattern("HHmm");

    private final TimeSlotRepositoryPort timeSlotRepositoryPort;
    private final VisitRequestRepositoryPort visitRequestRepositoryPort;
    private final VisitLockPort visitLockPort;
    private final PropertyRepositoryPort propertyRepositoryPort;
    private final DomainAuditLogPort domainAuditLogPort;

    public SchedulingApplicationService(
            TimeSlotRepositoryPort timeSlotRepositoryPort,
            VisitRequestRepositoryPort visitRequestRepositoryPort,
            VisitLockPort visitLockPort,
            PropertyRepositoryPort propertyRepositoryPort,
            DomainAuditLogPort domainAuditLogPort
    ) {
        this.timeSlotRepositoryPort = Objects.requireNonNull(
                timeSlotRepositoryPort, "timeSlotRepositoryPort is required");
        this.visitRequestRepositoryPort = Objects.requireNonNull(
                visitRequestRepositoryPort, "visitRequestRepositoryPort is required");
        this.visitLockPort = Objects.requireNonNull(visitLockPort, "visitLockPort is required");
        this.propertyRepositoryPort = Objects.requireNonNull(
                propertyRepositoryPort, "propertyRepositoryPort is required");
        this.domainAuditLogPort = domainAuditLogPort;
    }

    @Override
    public VisitRequest scheduleVisit(ScheduleVisitCommand command) {
        Objects.requireNonNull(command, "command is required");
        propertyRepositoryPort.findById(command.propertyId())
                .filter(p -> !p.isDeleted())
                .orElseThrow(() -> new DomainInvariantException(
                        "PROPERTY_NOT_FOUND",
                        "Cannot schedule visit for missing or deleted property: " + command.propertyId()
                ));

        VisitRequest visit = new VisitRequest(
                UUID.randomUUID(),
                command.propertyId(),
                command.tenantId(),
                command.visitorName(),
                command.slotStartAt(),
                command.slotEndAt(),
                command.notes(),
                VisitStatus.REQUESTED,
                AuditMetadata.create(command.tenantId())
        );
        VisitRequest saved = visitRequestRepositoryPort.save(visit);
        recordAudit(saved.visitId().toString(), "VISIT_SCHEDULED", command.tenantId(), Map.of("propertyId", saved.propertyId().toString()));
        return saved;
    }

    @Override
    public VisitRequest getVisit(UUID visitId) {
        return loadOrThrow(visitId);
    }

    @Override
    public List<VisitRequest> listVisits(UUID propertyId) {
        if (propertyId != null) {
            return visitRequestRepositoryPort.findByPropertyIdActive(propertyId);
        }
        return visitRequestRepositoryPort.findAllActive();
    }

    @Override
    public VisitRequest updateVisit(UpdateVisitCommand command) {
        Objects.requireNonNull(command, "command is required");
        VisitRequest visit = loadOrThrow(command.visitId());
        visit.updateScheduleOrStatus(command.slotStartAt(), command.slotEndAt(), command.status(), command.actorId());
        VisitRequest saved = visitRequestRepositoryPort.save(visit);
        recordAudit(saved.visitId().toString(), "VISIT_UPDATED", command.actorId(), Map.of("status", saved.status().name()));
        return saved;
    }

    @Override
    public VisitRequest softDeleteVisit(UUID visitId, String actorId) {
        VisitRequest visit = loadOrThrow(visitId);
        visit.softDelete(actorId);
        VisitRequest saved = visitRequestRepositoryPort.save(visit);
        recordAudit(saved.visitId().toString(), "VISIT_SOFT_DELETED", actorId, Map.of("status", saved.status().name()));
        return saved;
    }

    @Override
    public TimeSlot createTimeSlot(UUID propertyId, LocalDate date, String slot) {
        TimeSlot timeSlot = new TimeSlot(UUID.randomUUID(), propertyId, date, slot, TimeSlotStatus.AVAILABLE);
        return timeSlotRepositoryPort.save(timeSlot);
    }

    @Override
    public List<TimeSlot> listTimeSlots(UUID propertyId) {
        return timeSlotRepositoryPort.findByPropertyId(propertyId);
    }

    @Override
    public VisitRequest acquireLockAndCreateVisit(UUID timeSlotId, UUID tenantId) {
        TimeSlot timeSlot = timeSlotRepositoryPort.findById(timeSlotId)
                .orElseThrow(() -> new DomainInvariantException(
                        "TIME_SLOT_NOT_FOUND",
                        "TimeSlot not found: " + timeSlotId
                ));

        if (timeSlot.status() == TimeSlotStatus.BOOKED || timeSlot.status() == TimeSlotStatus.CANCELLED) {
            throw new DomainInvariantException(
                    "INV_03_SLOT_LOCKED",
                    "TimeSlot '" + timeSlotId + "' is no longer available for booking."
            );
        }

        UUID visitRequestId = UUID.randomUUID();
        String holderToken = tenantId + ":" + visitRequestId;
        boolean acquired = visitLockPort.tryAcquire(
                timeSlot.propertyId(),
                timeSlot.date(),
                timeSlot.slot(),
                holderToken
        );

        if (!acquired) {
            throw new DomainInvariantException(
                    "INV_03_SLOT_LOCKED",
                    "TimeSlot '" + timeSlotId + "' is currently held by another checkout session for "
                            + visitLockPort.lockTtlMinutes() + " minutes."
            );
        }

        Instant lockExpiresAt = Instant.now().plusSeconds(visitLockPort.lockTtlSeconds());
        String lockKey = visitLockPort.buildLockKey(timeSlot.propertyId(), timeSlot.date(), timeSlot.slot());
        Instant[] bounds = resolveSlotBounds(timeSlot.date(), timeSlot.slot());

        VisitRequest visitRequest = VisitRequest.forLockedTimeSlot(
                visitRequestId,
                timeSlot.timeSlotId(),
                timeSlot.propertyId(),
                tenantId,
                bounds[0],
                bounds[1],
                VisitStatus.PENDING_PAYMENT,
                visitLockPort.lockTtlMinutes(),
                lockKey,
                lockExpiresAt
        );
        VisitRequest saved = visitRequestRepositoryPort.save(visitRequest);
        recordAudit(
                saved.visitId().toString(),
                "VISIT_LOCK_ACQUIRED",
                tenantId.toString(),
                Map.of("timeSlotId", timeSlot.timeSlotId().toString(), "lockKey", lockKey)
        );
        return saved;
    }

    private static Instant[] resolveSlotBounds(LocalDate date, String slot) {
        Instant fallbackStart = date.atStartOfDay().toInstant(ZoneOffset.UTC);
        Instant fallbackEnd = fallbackStart.plus(30, ChronoUnit.MINUTES);
        if (slot == null || !slot.contains("-")) {
            return new Instant[] { fallbackStart, fallbackEnd };
        }
        String[] parts = slot.split("-", 2);
        if (parts[0].length() == 4 && parts[1].length() == 4) {
            try {
                LocalTime start = LocalTime.parse(parts[0], SLOT_TIME_FMT);
                LocalTime end = LocalTime.parse(parts[1], SLOT_TIME_FMT);
                Instant startAt = date.atTime(start).toInstant(ZoneOffset.UTC);
                Instant endAt = date.atTime(end).toInstant(ZoneOffset.UTC);
                if (endAt.isAfter(startAt)) {
                    return new Instant[] { startAt, endAt };
                }
            } catch (RuntimeException ignored) {
                // Fall back to default 30-minute window when slot string is non-standard.
            }
        }
        return new Instant[] { fallbackStart, fallbackEnd };
    }

    private VisitRequest loadOrThrow(UUID visitId) {
        return visitRequestRepositoryPort.findById(visitId)
                .filter(v -> !v.isDeleted())
                .orElseThrow(() -> new DomainInvariantException(
                        "VISIT_NOT_FOUND",
                        "VisitRequest not found: " + visitId
                ));
    }

    private void recordAudit(String aggregateId, String eventType, String actorId, Map<String, Object> metadata) {
        if (domainAuditLogPort != null) {
            domainAuditLogPort.append("VisitRequest", aggregateId, eventType, actorId, metadata);
        }
    }
}
