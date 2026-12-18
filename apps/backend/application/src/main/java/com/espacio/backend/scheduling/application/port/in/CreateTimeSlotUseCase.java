package com.espacio.backend.scheduling.application.port.in;

import com.espacio.backend.scheduling.domain.TimeSlot;
import java.time.LocalDate;
import java.util.UUID;

public interface CreateTimeSlotUseCase {

    TimeSlot createTimeSlot(UUID propertyId, LocalDate date, String slot);
}
