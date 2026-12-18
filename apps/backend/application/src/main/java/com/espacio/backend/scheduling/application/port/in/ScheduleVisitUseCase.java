package com.espacio.backend.scheduling.application.port.in;

import com.espacio.backend.scheduling.domain.VisitRequest;
import java.util.UUID;

public interface ScheduleVisitUseCase {

    VisitRequest acquireLockAndCreateVisit(UUID timeSlotId, UUID tenantId);
}
