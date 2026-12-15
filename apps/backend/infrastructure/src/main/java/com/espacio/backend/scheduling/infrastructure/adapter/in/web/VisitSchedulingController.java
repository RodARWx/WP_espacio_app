package com.espacio.backend.scheduling.infrastructure.adapter.in.web;

import com.espacio.backend.catalog.domain.DomainInvariantException;
import com.espacio.backend.scheduling.application.port.in.CreateTimeSlotUseCase;
import com.espacio.backend.scheduling.application.port.in.ListTimeSlotsUseCase;
import com.espacio.backend.scheduling.application.port.in.ManageVisitRequestUseCase;
import com.espacio.backend.scheduling.application.port.in.ScheduleVisitUseCase;
import com.espacio.backend.scheduling.domain.TimeSlot;
import com.espacio.backend.scheduling.domain.VisitRequest;
import com.espacio.backend.scheduling.domain.VisitStatus;
import com.espacio.backend.shared.domain.AuditMetadata;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.time.format.DateTimeFormatter;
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
 * Live E2E CRUD + logical soft-delete and Redis-locked TimeSlot endpoints for Visit Scheduling (GPWP-112 / GPWP-116).
 */
@RestController
@RequestMapping("/api/v1")
public class VisitSchedulingController {

    private static final Logger log = LoggerFactory.getLogger(VisitSchedulingController.class);

    private final ManageVisitRequestUseCase manageVisitRequestUseCase;
    private final CreateTimeSlotUseCase createTimeSlotUseCase;
    private final ListTimeSlotsUseCase listTimeSlotsUseCase;
    private final ScheduleVisitUseCase scheduleVisitUseCase;

    public VisitSchedulingController(
            ManageVisitRequestUseCase manageVisitRequestUseCase,
            CreateTimeSlotUseCase createTimeSlotUseCase,
            ListTimeSlotsUseCase listTimeSlotsUseCase,
            ScheduleVisitUseCase scheduleVisitUseCase
    ) {
        this.manageVisitRequestUseCase = manageVisitRequestUseCase;
        this.createTimeSlotUseCase = createTimeSlotUseCase;
        this.listTimeSlotsUseCase = listTimeSlotsUseCase;
        this.scheduleVisitUseCase = scheduleVisitUseCase;
    }

    @GetMapping("/visits")
    public ResponseEntity<List<VisitResponse>> listActive(
            @RequestParam(required = false) UUID propertyId
    ) {
        List<VisitResponse> items = manageVisitRequestUseCase.listVisits(propertyId).stream()
                .map(VisitResponse::from)
                .toList();
        return ResponseEntity.ok(items);
    }

    @GetMapping("/visits/{visitId}")
    public ResponseEntity<VisitResponse> getById(@PathVariable UUID visitId) {
        return ResponseEntity.ok(VisitResponse.from(manageVisitRequestUseCase.getVisit(visitId)));
    }

    @PostMapping("/visits")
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

    @PatchMapping("/visits/{visitId}")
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

    @DeleteMapping("/visits/{visitId}")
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

    @GetMapping("/properties/{propertyId}/time-slots")
    public ResponseEntity<List<TimeSlot>> listTimeSlots(@PathVariable UUID propertyId) {
        return ResponseEntity.ok(listTimeSlotsUseCase.listTimeSlots(propertyId));
    }

    @PostMapping("/properties/{propertyId}/time-slots")
    public ResponseEntity<TimeSlot> createTimeSlot(
            @PathVariable UUID propertyId,
            @Valid @RequestBody CreateTimeSlotRequest request
    ) {
        LocalDate resolvedDate = request.resolvedDate();
        String resolvedSlot = request.resolvedSlot();
        TimeSlot created = createTimeSlotUseCase.createTimeSlot(propertyId, resolvedDate, resolvedSlot);
        return ResponseEntity.status(HttpStatus.CREATED).body(created);
    }

    @PostMapping("/time-slots/{timeSlotId}/visit-requests")
    public ResponseEntity<VisitRequestResponse> createVisitRequest(
            @PathVariable UUID timeSlotId,
            @RequestHeader(value = "X-Tenant-ID", required = false) UUID tenantIdHeader,
            @RequestHeader(value = "X-User-Id", required = false) String userIdHeader,
            @RequestBody(required = false) CreateVisitRequestPayload body
    ) {
        UUID tenantId = tenantIdHeader;
        if (tenantId == null && body != null && body.tenantId() != null) {
            tenantId = body.tenantId();
        }
        if (tenantId == null && userIdHeader != null && !userIdHeader.isBlank()) {
            try {
                tenantId = UUID.fromString(userIdHeader.trim());
            } catch (IllegalArgumentException ignored) {
                // X-User-Id may be a non-UUID identifier; validation below will reject.
            }
        }
        if (tenantId == null) {
            throw new DomainInvariantException(
                    "TENANT_ID_REQUIRED",
                    "A valid tenant identifier is required (X-Tenant-ID, X-User-Id UUID, or tenantId in body)"
            );
        }

        VisitRequest visit = scheduleVisitUseCase.acquireLockAndCreateVisit(timeSlotId, tenantId);
        return ResponseEntity.status(HttpStatus.CREATED).body(VisitRequestResponse.from(visit));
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

    public record CreateTimeSlotRequest(
            LocalDate date,
            String slot,
            Instant startTime,
            Instant endTime
    ) {
        private static final DateTimeFormatter SLOT_TIME_FMT = DateTimeFormatter.ofPattern("HHmm");

        LocalDate resolvedDate() {
            if (date != null) {
                return date;
            }
            if (startTime != null) {
                return startTime.atOffset(ZoneOffset.UTC).toLocalDate();
            }
            throw new IllegalArgumentException("Either date or startTime is required");
        }

        String resolvedSlot() {
            if (slot != null && !slot.isBlank()) {
                return slot;
            }
            if (startTime != null && endTime != null) {
                String start = SLOT_TIME_FMT.format(startTime.atOffset(ZoneOffset.UTC));
                String end = SLOT_TIME_FMT.format(endTime.atOffset(ZoneOffset.UTC));
                return start + "-" + end;
            }
            throw new IllegalArgumentException("Either slot or startTime/endTime is required");
        }
    }

    public record CreateVisitRequestPayload(UUID tenantId) {}

    public record VisitRequestResponse(
            UUID visitRequestId,
            UUID timeSlotId,
            UUID propertyId,
            String tenantId,
            String status,
            int lockTtlMinutes,
            String lockKey,
            Instant lockExpiresAt,
            String visitCheckInToken
    ) {
        static VisitRequestResponse from(VisitRequest visit) {
            return new VisitRequestResponse(
                    visit.visitRequestId(),
                    visit.timeSlotId(),
                    visit.propertyId(),
                    visit.tenantId(),
                    visit.status().name(),
                    visit.lockTtlMinutes(),
                    visit.lockKey(),
                    visit.lockExpiresAt(),
                    null
            );
        }
    }
}
