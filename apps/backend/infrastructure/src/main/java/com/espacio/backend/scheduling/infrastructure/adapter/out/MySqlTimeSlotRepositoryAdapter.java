package com.espacio.backend.scheduling.infrastructure.adapter.out;

import com.espacio.backend.scheduling.application.port.out.TimeSlotRepositoryPort;
import com.espacio.backend.scheduling.domain.TimeSlot;
import com.espacio.backend.scheduling.domain.TimeSlotStatus;
import com.espacio.backend.scheduling.infrastructure.persistence.SpringDataTimeSlotJpaRepository;
import com.espacio.backend.scheduling.infrastructure.persistence.TimeSlotJpaEntity;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Primary;
import org.springframework.stereotype.Repository;

/**
 * MySQL/JPA outbound adapter for TimeSlotRepositoryPort.
 */
@Repository
@Primary
@ConditionalOnProperty(name = "spring.datasource.url")
public class MySqlTimeSlotRepositoryAdapter implements TimeSlotRepositoryPort {

    private final SpringDataTimeSlotJpaRepository jpaRepository;

    public MySqlTimeSlotRepositoryAdapter(SpringDataTimeSlotJpaRepository jpaRepository) {
        this.jpaRepository = jpaRepository;
    }

    @Override
    public TimeSlot save(TimeSlot timeSlot) {
        TimeSlotJpaEntity saved = jpaRepository.save(toEntity(timeSlot));
        return toDomain(saved);
    }

    @Override
    public List<TimeSlot> findByPropertyId(UUID propertyId) {
        return jpaRepository
                .findAllBySpaceIdOrderBySlotDateAscSlotLabelAsc(propertyId.toString())
                .stream()
                .map(this::toDomain)
                .toList();
    }

    @Override
    public Optional<TimeSlot> findById(UUID timeSlotId) {
        return jpaRepository.findById(timeSlotId.toString()).map(this::toDomain);
    }

    private TimeSlotJpaEntity toEntity(TimeSlot timeSlot) {

        TimeSlotJpaEntity entity = jpaRepository.findById(timeSlot.timeSlotId().toString())
            .orElseGet(TimeSlotJpaEntity::new);
        entity.setTimeSlotId(timeSlot.timeSlotId().toString());
        entity.setSpaceId(timeSlot.propertyId().toString());
        entity.setSlotDate(timeSlot.date());
        entity.setSlotLabel(timeSlot.slot());
        entity.setStatus(timeSlot.status().name());
        return entity;
    }

    private TimeSlot toDomain(TimeSlotJpaEntity entity) {
        return new TimeSlot(
                UUID.fromString(entity.getTimeSlotId()),
                UUID.fromString(entity.getSpaceId()),
                entity.getSlotDate(),
                entity.getSlotLabel(),
                TimeSlotStatus.valueOf(entity.getStatus())
        );
    }
}
