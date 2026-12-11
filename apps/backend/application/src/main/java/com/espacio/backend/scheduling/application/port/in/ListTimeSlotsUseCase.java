package com.espacio.backend.scheduling.application.port.in;

import com.espacio.backend.scheduling.domain.TimeSlot;
import java.util.List;
import java.util.UUID;

public interface ListTimeSlotsUseCase {

    List<TimeSlot> listTimeSlots(UUID propertyId);
}
