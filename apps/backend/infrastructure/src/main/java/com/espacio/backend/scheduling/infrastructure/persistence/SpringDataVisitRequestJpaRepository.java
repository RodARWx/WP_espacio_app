package com.espacio.backend.scheduling.infrastructure.persistence;

import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

/**
 * Spring Data JPA repository for active (non-soft-deleted) VisitRequest records.
 */
public interface SpringDataVisitRequestJpaRepository extends JpaRepository<VisitRequestJpaEntity, String> {

    Optional<VisitRequestJpaEntity> findByBookingIdAndDeletedAtIsNullAndStatusNot(String bookingId, String status);

    List<VisitRequestJpaEntity> findAllByDeletedAtIsNullAndStatusNot(String status);

    List<VisitRequestJpaEntity> findAllBySpaceIdAndDeletedAtIsNullAndStatusNot(String spaceId, String status);
}
