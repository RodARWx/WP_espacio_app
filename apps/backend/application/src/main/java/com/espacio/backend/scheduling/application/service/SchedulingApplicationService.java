package com.espacio.backend.scheduling.application.service;

import com.espacio.backend.catalog.application.port.out.PropertyRepositoryPort;
import com.espacio.backend.catalog.domain.DomainInvariantException;
import com.espacio.backend.scheduling.application.port.in.ManageVisitRequestUseCase;
import com.espacio.backend.scheduling.application.port.out.VisitRequestRepositoryPort;
import com.espacio.backend.scheduling.domain.VisitRequest;
import com.espacio.backend.scheduling.domain.VisitStatus;
import com.espacio.backend.shared.application.port.out.DomainAuditLogPort;
import com.espacio.backend.shared.domain.AuditMetadata;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;

public final class SchedulingApplicationService implements ManageVisitRequestUseCase {

    private final VisitRequestRepositoryPort visitRequestRepositoryPort;
    private final PropertyRepositoryPort propertyRepositoryPort;
    private final DomainAuditLogPort domainAuditLogPort;

    public SchedulingApplicationService(
            VisitRequestRepositoryPort visitRequestRepositoryPort,
            PropertyRepositoryPort propertyRepositoryPort,
            DomainAuditLogPort domainAuditLogPort
    ) {
        this.visitRequestRepositoryPort = Objects.requireNonNull(visitRequestRepositoryPort, "visitRequestRepositoryPort is required");
        this.propertyRepositoryPort = Objects.requireNonNull(propertyRepositoryPort, "propertyRepositoryPort is required");
        this.domainAuditLogPort = domainAuditLogPort;
    }

    @Override
    public VisitRequest scheduleVisit(ScheduleVisitCommand command) {
        Objects.requireNonNull(command, "command is required");
        propertyRepositoryPort.findById(command.propertyId())
                .filter(p -> !p.isDeleted())
                .orElseThrow(() -> new DomainInvariantException(
                        "PROPERTY_NOT_FOUND",
                        "Cannot schedule visit for missing or deleted property: " + command.propertyId()
                ));

        VisitRequest visit = new VisitRequest(
                UUID.randomUUID(),
                command.propertyId(),
                command.tenantId(),
                command.visitorName(),
                command.slotStartAt(),
                command.slotEndAt(),
                command.notes(),
                VisitStatus.REQUESTED,
                AuditMetadata.create(command.tenantId())
        );
        VisitRequest saved = visitRequestRepositoryPort.save(visit);
        recordAudit(saved.visitId().toString(), "VISIT_SCHEDULED", command.tenantId(), Map.of("propertyId", saved.propertyId().toString()));
        return saved;
    }

    @Override
    public VisitRequest getVisit(UUID visitId) {
        return loadOrThrow(visitId);
    }

    @Override
    public List<VisitRequest> listVisits(UUID propertyId) {
        if (propertyId != null) {
            return visitRequestRepositoryPort.findByPropertyIdActive(propertyId);
        }
        return visitRequestRepositoryPort.findAllActive();
    }

    @Override
    public VisitRequest updateVisit(UpdateVisitCommand command) {
        Objects.requireNonNull(command, "command is required");
        VisitRequest visit = loadOrThrow(command.visitId());
        visit.updateScheduleOrStatus(command.slotStartAt(), command.slotEndAt(), command.status(), command.actorId());
        VisitRequest saved = visitRequestRepositoryPort.save(visit);
        recordAudit(saved.visitId().toString(), "VISIT_UPDATED", command.actorId(), Map.of("status", saved.status().name()));
        return saved;
    }

    @Override
    public VisitRequest softDeleteVisit(UUID visitId, String actorId) {
        VisitRequest visit = loadOrThrow(visitId);
        visit.softDelete(actorId);
        VisitRequest saved = visitRequestRepositoryPort.save(visit);
        recordAudit(saved.visitId().toString(), "VISIT_SOFT_DELETED", actorId, Map.of("status", saved.status().name()));
        return saved;
    }

    private VisitRequest loadOrThrow(UUID visitId) {
        return visitRequestRepositoryPort.findById(visitId)
                .filter(v -> !v.isDeleted())
                .orElseThrow(() -> new DomainInvariantException(
                        "VISIT_NOT_FOUND",
                        "VisitRequest not found: " + visitId
                ));
    }

    private void recordAudit(String aggregateId, String eventType, String actorId, Map<String, Object> metadata) {
        if (domainAuditLogPort != null) {
            domainAuditLogPort.append("VisitRequest", aggregateId, eventType, actorId, metadata);
        }
    }
}
