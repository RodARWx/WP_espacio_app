package com.espacio.backend.scheduling.application.port.out;

import com.espacio.backend.scheduling.domain.TimeSlot;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface TimeSlotRepositoryPort {

    TimeSlot save(TimeSlot timeSlot);

    List<TimeSlot> findByPropertyId(UUID propertyId);

    Optional<TimeSlot> findById(UUID timeSlotId);
}
