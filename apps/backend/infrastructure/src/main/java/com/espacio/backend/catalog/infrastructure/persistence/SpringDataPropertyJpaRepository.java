package com.espacio.backend.catalog.infrastructure.persistence;

import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

/**
 * Spring Data JPA repository for active (non-soft-deleted) Property records.
 */
public interface SpringDataPropertyJpaRepository extends JpaRepository<PropertyJpaEntity, String> {

    Optional<PropertyJpaEntity> findBySpaceIdAndDeletedAtIsNullAndStatusNot(String spaceId, String status);

    List<PropertyJpaEntity> findAllByDeletedAtIsNullAndStatusNot(String status);
}
