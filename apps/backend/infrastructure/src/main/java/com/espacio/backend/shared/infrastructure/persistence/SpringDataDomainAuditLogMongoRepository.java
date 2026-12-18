package com.espacio.backend.shared.infrastructure.persistence;

import java.util.List;
import org.springframework.data.mongodb.repository.MongoRepository;

/**
 * Spring Data MongoDB repository for `domain_audit_logs`.
 */
public interface SpringDataDomainAuditLogMongoRepository
        extends MongoRepository<DomainAuditLogDocument, String> {

    List<DomainAuditLogDocument> findByAggregateTypeAndAggregateIdAndDeletedAtIsNullAndStatusNotOrderByOccurredAtAsc(
            String aggregateType,
            String aggregateId,
            String status
    );
}
