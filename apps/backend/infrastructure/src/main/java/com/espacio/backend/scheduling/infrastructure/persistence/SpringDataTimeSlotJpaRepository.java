package com.espacio.backend.scheduling.infrastructure.persistence;

import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

/**
 * Spring Data JPA repository for TimeSlot records.
 */
public interface SpringDataTimeSlotJpaRepository extends JpaRepository<TimeSlotJpaEntity, String> {

    List<TimeSlotJpaEntity> findAllBySpaceIdOrderBySlotDateAscSlotLabelAsc(String spaceId);
}
