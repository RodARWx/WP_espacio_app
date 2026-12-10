package com.espacio.backend.scheduling.infrastructure.adapter.out;

import com.espacio.backend.scheduling.application.port.out.TimeSlotRepositoryPort;
import com.espacio.backend.scheduling.domain.TimeSlot;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import org.springframework.stereotype.Repository;

@Repository
public class InMemoryTimeSlotRepositoryAdapter implements TimeSlotRepositoryPort {

    private final Map<UUID, TimeSlot> store = new ConcurrentHashMap<>();

    @Override
    public TimeSlot save(TimeSlot timeSlot) {
        store.put(timeSlot.timeSlotId(), timeSlot);
        return timeSlot;
    }

    @Override
    public List<TimeSlot> findByPropertyId(UUID propertyId) {
        return store.values().stream()
                .filter(slot -> slot.propertyId().equals(propertyId))
                .sorted(Comparator.comparing(TimeSlot::date).thenComparing(TimeSlot::slot))
                .toList();
    }

    @Override
    public Optional<TimeSlot> findById(UUID timeSlotId) {
        return Optional.ofNullable(store.get(timeSlotId));
    }
}
