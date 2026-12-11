package com.espacio.backend.shared.application.port.out;

import com.espacio.backend.shared.domain.AuditMetadata;
import java.time.Instant;
import java.util.List;
import java.util.Map;

/**
 * Outbound port for MongoDB domain_audit_logs persistence (BE-20.2).
 * Physical DELETE operations are prohibited; records use logical soft-delete.
 */
public interface DomainAuditLogPort {

    record AuditEntry(
            String id,
            String aggregateType,
            String aggregateId,
            String eventType,
            String actorId,
            Instant occurredAt,
            Map<String, Object> metadata,
            AuditMetadata audit
    ) {}

    AuditEntry append(
            String aggregateType,
            String aggregateId,
            String eventType,
            String actorId,
            Map<String, Object> metadata
    );

    List<AuditEntry> findActiveByAggregate(String aggregateType, String aggregateId);

    void softDeleteByAggregate(String aggregateType, String aggregateId, String actorId);
}
