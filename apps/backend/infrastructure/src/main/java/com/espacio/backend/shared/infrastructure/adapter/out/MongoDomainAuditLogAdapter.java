package com.espacio.backend.shared.infrastructure.adapter.out;

import com.espacio.backend.shared.application.port.out.DomainAuditLogPort;
import com.espacio.backend.shared.domain.AuditMetadata;
import com.espacio.backend.shared.infrastructure.persistence.DomainAuditLogDocument;
import com.espacio.backend.shared.infrastructure.persistence.SpringDataDomainAuditLogMongoRepository;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Primary;
import org.springframework.stereotype.Repository;

/**
 * MongoDB outbound adapter for DomainAuditLogPort (BE-20.2 / GPWP-153).
 * Physical DELETE is prohibited; softDeleteByAggregate marks matching entries DELETED with deletedAt.
 */
@Repository
@Primary
@ConditionalOnProperty(name = "spring.data.mongodb.uri")
public class MongoDomainAuditLogAdapter implements DomainAuditLogPort {

    private final SpringDataDomainAuditLogMongoRepository mongoRepository;

    public MongoDomainAuditLogAdapter(SpringDataDomainAuditLogMongoRepository mongoRepository) {
        this.mongoRepository = mongoRepository;
    }

    @Override
    public AuditEntry append(
            String aggregateType,
            String aggregateId,
            String eventType,
            String actorId,
            Map<String, Object> metadata
    ) {
        String resolvedActor = actorId == null || actorId.isBlank() ? "system" : actorId;
        Instant now = Instant.now();
        AuditMetadata audit = new AuditMetadata(
                resolvedActor,
                now,
                now,
                resolvedActor,
                AuditMetadata.RecordStatus.ACTIVE,
                null
        );

        DomainAuditLogDocument doc = new DomainAuditLogDocument();
        doc.setId(UUID.randomUUID().toString());
        doc.setAggregateType(aggregateType);
        doc.setAggregateId(aggregateId);
        doc.setEventType(eventType);
        doc.setActorId(resolvedActor);
        doc.setUserId(audit.userId());
        doc.setStatus(audit.status().name());
        doc.setOccurredAt(now);
        doc.setCreatedAt(audit.createdAt());
        doc.setUpdatedAt(audit.updatedAt());
        doc.setUpdatedBy(audit.updatedBy());
        doc.setDeletedAt(null);
        doc.setMetadata(metadata == null ? Map.of() : Map.copyOf(metadata));

        DomainAuditLogDocument saved = mongoRepository.save(doc);
        return toEntry(saved);
    }

    @Override
    public List<AuditEntry> findActiveByAggregate(String aggregateType, String aggregateId) {
        return mongoRepository
                .findByAggregateTypeAndAggregateIdAndDeletedAtIsNullAndStatusNotOrderByOccurredAtAsc(
                        aggregateType,
                        aggregateId,
                        AuditMetadata.RecordStatus.DELETED.name()
                )
                .stream()
                .map(this::toEntry)
                .toList();
    }

    @Override
    public void softDeleteByAggregate(String aggregateType, String aggregateId, String actorId) {
        List<DomainAuditLogDocument> activeDocs = mongoRepository
                .findByAggregateTypeAndAggregateIdAndDeletedAtIsNullAndStatusNotOrderByOccurredAtAsc(
                        aggregateType,
                        aggregateId,
                        AuditMetadata.RecordStatus.DELETED.name()
                );
        if (activeDocs.isEmpty()) {
            return;
        }
        String resolvedActor = actorId == null || actorId.isBlank() ? "system" : actorId;
        Instant now = Instant.now();
        for (DomainAuditLogDocument doc : activeDocs) {
            doc.setStatus(AuditMetadata.RecordStatus.DELETED.name());
            doc.setDeletedAt(now);
            doc.setUpdatedAt(now);
            doc.setUpdatedBy(resolvedActor);
        }
        mongoRepository.saveAll(activeDocs);
    }

    private AuditEntry toEntry(DomainAuditLogDocument doc) {
        AuditMetadata.RecordStatus status = AuditMetadata.RecordStatus.valueOf(doc.getStatus());
        AuditMetadata audit = new AuditMetadata(
                doc.getUserId(),
                doc.getCreatedAt(),
                doc.getUpdatedAt(),
                doc.getUpdatedBy(),
                status,
                doc.getDeletedAt()
        );
        return new AuditEntry(
                doc.getId(),
                doc.getAggregateType(),
                doc.getAggregateId(),
                doc.getEventType(),
                doc.getActorId(),
                doc.getOccurredAt(),
                doc.getMetadata() == null ? Map.of() : doc.getMetadata(),
                audit
        );
    }
}
