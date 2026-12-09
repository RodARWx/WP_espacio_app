package com.espacio.backend.scheduling.infrastructure.adapter.in.web;

import com.espacio.backend.scheduling.application.port.in.ManageVisitRequestUseCase;
import com.espacio.backend.scheduling.domain.VisitRequest;
import com.espacio.backend.scheduling.domain.VisitStatus;
import com.espacio.backend.shared.domain.AuditMetadata;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * Live E2E CRUD + logical soft-delete endpoints for Visit Scheduling (GPWP-112 / BE-21).
 */
@RestController
@RequestMapping("/api/v1/visits")
public class VisitSchedulingController {

    private static final Logger log = LoggerFactory.getLogger(VisitSchedulingController.class);

    private final ManageVisitRequestUseCase manageVisitRequestUseCase;

    public VisitSchedulingController(ManageVisitRequestUseCase manageVisitRequestUseCase) {
        this.manageVisitRequestUseCase = manageVisitRequestUseCase;
    }

    @GetMapping
    public ResponseEntity<List<VisitResponse>> listActive(
            @RequestParam(required = false) UUID propertyId
    ) {
        List<VisitResponse> items = manageVisitRequestUseCase.listVisits(propertyId).stream()
                .map(VisitResponse::from)
                .toList();
        return ResponseEntity.ok(items);
    }

    @GetMapping("/{visitId}")
    public ResponseEntity<VisitResponse> getById(@PathVariable UUID visitId) {
        return ResponseEntity.ok(VisitResponse.from(manageVisitRequestUseCase.getVisit(visitId)));
    }

    @PostMapping
    public ResponseEntity<VisitResponse> schedule(
            @RequestHeader(value = "X-User-Id", required = false) String headerUserId,
            @Valid @RequestBody ScheduleVisitRequest request
    ) {
        String actorId = resolveActor(headerUserId, request.tenantId());
        VisitRequest created = manageVisitRequestUseCase.scheduleVisit(
                new ManageVisitRequestUseCase.ScheduleVisitCommand(
                        request.propertyId(),
                        actorId,
                        request.visitorName(),
                        request.slotStartAt(),
                        request.slotEndAt(),
                        request.notes()
                )
        );
        log.info(
                "E2E_TX user_id={} action=VISIT_SCHEDULED entity_type=VisitRequest entity_id={} property_id={} status={}",
                created.audit().userId(),
                created.visitId(),
                created.propertyId(),
                created.status()
        );
        return ResponseEntity.status(HttpStatus.CREATED).body(VisitResponse.from(created));
    }

    @PatchMapping("/{visitId}")
    public ResponseEntity<VisitResponse> update(
            @PathVariable UUID visitId,
            @RequestHeader(value = "X-User-Id", required = false) String headerUserId,
            @RequestBody UpdateVisitRequest request
    ) {
        String actorId = resolveActor(headerUserId, request.actorId());
        VisitRequest updated = manageVisitRequestUseCase.updateVisit(
                new ManageVisitRequestUseCase.UpdateVisitCommand(
                        visitId,
                        request.slotStartAt(),
                        request.slotEndAt(),
                        request.status(),
                        actorId
                )
        );
        log.info(
                "E2E_TX user_id={} action=VISIT_UPDATED entity_type=VisitRequest entity_id={} status={}",
                actorId,
                updated.visitId(),
                updated.status()
        );
        return ResponseEntity.ok(VisitResponse.from(updated));
    }

    @DeleteMapping("/{visitId}")
    public ResponseEntity<VisitResponse> softDelete(
            @PathVariable UUID visitId,
            @RequestHeader(value = "X-User-Id", required = false) String headerUserId
    ) {
        String actorId = resolveActor(headerUserId, "system-actor");
        VisitRequest deleted = manageVisitRequestUseCase.softDeleteVisit(visitId, actorId);
        log.info(
                "E2E_TX user_id={} action=VISIT_SOFT_DELETED entity_type=VisitRequest entity_id={} status={} deleted_at={}",
                actorId,
                deleted.visitId(),
                deleted.status(),
                deleted.audit().deletedAt()
        );
        return ResponseEntity.ok(VisitResponse.from(deleted));
    }

    private static String resolveActor(String headerUserId, String fallback) {
        if (headerUserId != null && !headerUserId.isBlank()) {
            return headerUserId;
        }
        return (fallback == null || fallback.isBlank()) ? "anonymous-tenant" : fallback;
    }

    public record ScheduleVisitRequest(
            @NotNull UUID propertyId,
            String tenantId,
            @NotBlank String visitorName,
            @NotNull Instant slotStartAt,
            @NotNull Instant slotEndAt,
            String notes
    ) {}

    public record UpdateVisitRequest(
            String actorId,
            Instant slotStartAt,
            Instant slotEndAt,
            VisitStatus status
    ) {}

    public record VisitAuditResponse(
            String userId,
            Instant createdAt,
            Instant updatedAt,
            String updatedBy,
            String recordStatus,
            Instant deletedAt
    ) {
        static VisitAuditResponse from(AuditMetadata audit) {
            return new VisitAuditResponse(
                    audit.userId(),
                    audit.createdAt(),
                    audit.updatedAt(),
                    audit.updatedBy(),
                    audit.status().name(),
                    audit.deletedAt()
            );
        }
    }

    public record VisitResponse(
            UUID visitId,
            UUID propertyId,
            String tenantId,
            String visitorName,
            Instant slotStartAt,
            Instant slotEndAt,
            String notes,
            String status,
            VisitAuditResponse audit
    ) {
        static VisitResponse from(VisitRequest visit) {
            return new VisitResponse(
                    visit.visitId(),
                    visit.propertyId(),
                    visit.tenantId(),
                    visit.visitorName(),
                    visit.slotStartAt(),
                    visit.slotEndAt(),
                    visit.notes(),
                    visit.status().name(),
                    VisitAuditResponse.from(visit.audit())
            );
        }
    }
}
