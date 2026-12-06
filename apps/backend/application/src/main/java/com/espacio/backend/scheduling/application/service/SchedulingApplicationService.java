package com.espacio.backend.scheduling.application.service;

import com.espacio.backend.catalog.domain.DomainInvariantException;
import com.espacio.backend.scheduling.application.port.in.CreateTimeSlotUseCase;
import com.espacio.backend.scheduling.application.port.in.ListTimeSlotsUseCase;
import com.espacio.backend.scheduling.application.port.in.ScheduleVisitUseCase;
import com.espacio.backend.scheduling.application.port.out.TimeSlotRepositoryPort;
import com.espacio.backend.scheduling.application.port.out.VisitLockPort;
import com.espacio.backend.scheduling.application.port.out.VisitRequestRepositoryPort;
import com.espacio.backend.scheduling.domain.TimeSlot;
import com.espacio.backend.scheduling.domain.TimeSlotStatus;
import com.espacio.backend.scheduling.domain.VisitRequest;
import com.espacio.backend.scheduling.domain.VisitStatus;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Objects;
import java.util.UUID;

public final class SchedulingApplicationService
        implements CreateTimeSlotUseCase, ListTimeSlotsUseCase, ScheduleVisitUseCase {

    private final TimeSlotRepositoryPort timeSlotRepositoryPort;
    private final VisitRequestRepositoryPort visitRequestRepositoryPort;
    private final VisitLockPort visitLockPort;

    public SchedulingApplicationService(
            TimeSlotRepositoryPort timeSlotRepositoryPort,
            VisitRequestRepositoryPort visitRequestRepositoryPort,
            VisitLockPort visitLockPort
    ) {
        this.timeSlotRepositoryPort = Objects.requireNonNull(
                timeSlotRepositoryPort, "timeSlotRepositoryPort is required");
        this.visitRequestRepositoryPort = Objects.requireNonNull(
                visitRequestRepositoryPort, "visitRequestRepositoryPort is required");
        this.visitLockPort = Objects.requireNonNull(visitLockPort, "visitLockPort is required");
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

        VisitRequest visitRequest = new VisitRequest(
                visitRequestId,
                timeSlot.timeSlotId(),
                timeSlot.propertyId(),
                tenantId,
                VisitStatus.PENDING_PAYMENT,
                visitLockPort.lockTtlMinutes(),
                lockKey,
                lockExpiresAt
        );
        return visitRequestRepositoryPort.save(visitRequest);
    }
}
