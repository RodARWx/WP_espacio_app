package com.espacio.backend.scheduling.infrastructure.adapter.out;

import com.espacio.backend.scheduling.application.port.out.VisitRequestRepositoryPort;
import com.espacio.backend.scheduling.domain.VisitRequest;
import com.espacio.backend.scheduling.domain.VisitStatus;
import com.espacio.backend.scheduling.infrastructure.persistence.SpringDataVisitRequestJpaRepository;
import com.espacio.backend.scheduling.infrastructure.persistence.VisitRequestJpaEntity;
import com.espacio.backend.shared.domain.AuditMetadata;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Primary;
import org.springframework.stereotype.Repository;

/**
 * MySQL/JPA outbound adapter for VisitRequestRepositoryPort.
 * Physical DELETE is prohibited; soft-deleted visits (deleted_at != null or status=DELETED)
 * are excluded from active queries.
 */
@Repository
@Primary
@ConditionalOnProperty(name = "spring.datasource.url")
public class MySqlVisitRequestRepositoryAdapter implements VisitRequestRepositoryPort {

    private final SpringDataVisitRequestJpaRepository jpaRepository;

    public MySqlVisitRequestRepositoryAdapter(SpringDataVisitRequestJpaRepository jpaRepository) {
        this.jpaRepository = jpaRepository;
    }

    @Override
    public Optional<VisitRequest> findById(UUID visitId) {
        return jpaRepository
                .findByBookingIdAndDeletedAtIsNullAndStatusNot(visitId.toString(), VisitStatus.DELETED.name())
                .map(this::toDomain);
    }

    @Override
    public List<VisitRequest> findAllActive() {
        return jpaRepository
                .findAllByDeletedAtIsNullAndStatusNot(VisitStatus.DELETED.name())
                .stream()
                .map(this::toDomain)
                .toList();
    }

    @Override
    public List<VisitRequest> findByPropertyIdActive(UUID propertyId) {
        return jpaRepository
                .findAllBySpaceIdAndDeletedAtIsNullAndStatusNot(propertyId.toString(), VisitStatus.DELETED.name())
                .stream()
                .map(this::toDomain)
                .toList();
    }

    @Override
    public VisitRequest save(VisitRequest visitRequest) {
        VisitRequestJpaEntity saved = jpaRepository.save(toEntity(visitRequest));
        return toDomain(saved);
    }

    private VisitRequestJpaEntity toEntity(VisitRequest visit) {
        VisitRequestJpaEntity entity = new VisitRequestJpaEntity();
        entity.setBookingId(visit.visitId().toString());
        entity.setSpaceId(visit.propertyId().toString());
        entity.setTenantId(visit.tenantId());
        entity.setVisitorName(visit.visitorName());
        entity.setNotes(visit.notes());
        entity.setUserId(visit.audit().userId());
        entity.setTimeSlotId(visit.timeSlotId() == null ? null : visit.timeSlotId().toString());
        entity.setSlotStartAt(visit.slotStartAt());
        entity.setSlotEndAt(visit.slotEndAt());
        entity.setStatus(visit.status().name());
        entity.setLockExpiresAt(visit.lockExpiresAt());
        entity.setLockTtlMinutes(visit.lockTtlMinutes());
        entity.setLockKey(visit.lockKey());
        entity.setCreatedAt(visit.audit().createdAt());
        entity.setUpdatedAt(visit.audit().updatedAt());
        entity.setUpdatedBy(visit.audit().updatedBy());
        entity.setDeletedAt(visit.audit().deletedAt());
        return entity;
    }

    private VisitRequest toDomain(VisitRequestJpaEntity entity) {
        VisitStatus status = VisitStatus.valueOf(entity.getStatus());
        AuditMetadata.RecordStatus recordStatus =
                (entity.getDeletedAt() != null || status == VisitStatus.DELETED)
                        ? AuditMetadata.RecordStatus.DELETED
                        : AuditMetadata.RecordStatus.ACTIVE;

        AuditMetadata audit = new AuditMetadata(
                entity.getUserId(),
                entity.getCreatedAt(),
                entity.getUpdatedAt(),
                entity.getUpdatedBy(),
                recordStatus,
                entity.getDeletedAt()
        );

        return VisitRequest.rehydrate(
                UUID.fromString(entity.getBookingId()),
                entity.getTimeSlotId() == null ? null : UUID.fromString(entity.getTimeSlotId()),
                UUID.fromString(entity.getSpaceId()),
                entity.getTenantId(),
                entity.getVisitorName(),
                entity.getSlotStartAt(),
                entity.getSlotEndAt(),
                entity.getNotes(),
                status,
                entity.getLockTtlMinutes(),
                entity.getLockKey(),
                entity.getLockExpiresAt(),
                audit
        );
    }
}
