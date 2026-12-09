package com.espacio.backend.shared.infrastructure.adapter.out;

import com.espacio.backend.shared.application.port.out.DomainAuditLogPort;
import com.espacio.backend.shared.domain.AuditMetadata;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.CopyOnWriteArrayList;
import org.springframework.stereotype.Repository;

/**
 * Outbound MongoDB domain_audit_logs adapter (BE-20.2).
 * Stores audit trail entries with userId, createdAt, updatedAt, updatedBy, status, and deletedAt.
 * Physical DELETE is prohibited.
 */
@Repository
public class InMemoryMongoAuditRepositoryAdapter implements DomainAuditLogPort {

    private final List<AuditEntry> entries = new CopyOnWriteArrayList<>();

    @Override
    public AuditEntry append(
            String aggregateType,
            String aggregateId,
            String eventType,
            String actorId,
            Map<String, Object> metadata
    ) {
        String resolvedActor = actorId == null || actorId.isBlank() ? "system" : actorId;
        AuditEntry entry = new AuditEntry(
                UUID.randomUUID().toString(),
                aggregateType,
                aggregateId,
                eventType,
                resolvedActor,
                Instant.now(),
                metadata == null ? Map.of() : Map.copyOf(metadata),
                AuditMetadata.create(resolvedActor)
        );
        entries.add(entry);
        return entry;
    }

    @Override
    public List<AuditEntry> findActiveByAggregate(String aggregateType, String aggregateId) {
        return entries.stream()
                .filter(e -> e.aggregateType().equals(aggregateType)
                        && e.aggregateId().equals(aggregateId)
                        && !e.audit().isDeleted())
                .toList();
    }

    @Override
    public void softDeleteByAggregate(String aggregateType, String aggregateId, String actorId) {
        for (int i = 0; i < entries.size(); i++) {
            AuditEntry current = entries.get(i);
            if (current.aggregateType().equals(aggregateType)
                    && current.aggregateId().equals(aggregateId)
                    && !current.audit().isDeleted()) {
                entries.set(i, new AuditEntry(
                        current.id(),
                        current.aggregateType(),
                        current.aggregateId(),
                        current.eventType(),
                        current.actorId(),
                        current.occurredAt(),
                        current.metadata(),
                        current.audit().softDelete(actorId)
                ));
            }
        }
    }
}
