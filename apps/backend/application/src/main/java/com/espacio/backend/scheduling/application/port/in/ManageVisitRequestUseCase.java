package com.espacio.backend.scheduling.application.port.in;

import com.espacio.backend.scheduling.domain.VisitRequest;
import com.espacio.backend.scheduling.domain.VisitStatus;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

public interface ManageVisitRequestUseCase {

    record ScheduleVisitCommand(
            UUID propertyId,
            String tenantId,
            String visitorName,
            Instant slotStartAt,
            Instant slotEndAt,
            String notes
    ) {}

    record UpdateVisitCommand(
            UUID visitId,
            Instant slotStartAt,
            Instant slotEndAt,
            VisitStatus status,
            String actorId
    ) {}

    VisitRequest scheduleVisit(ScheduleVisitCommand command);

    VisitRequest getVisit(UUID visitId);

    List<VisitRequest> listVisits(UUID propertyId);

    VisitRequest updateVisit(UpdateVisitCommand command);

    VisitRequest softDeleteVisit(UUID visitId, String actorId);
}
