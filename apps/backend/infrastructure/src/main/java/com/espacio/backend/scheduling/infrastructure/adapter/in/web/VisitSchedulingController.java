package com.espacio.backend.scheduling.infrastructure.adapter.in.web;

import com.espacio.backend.scheduling.application.port.in.CreateTimeSlotUseCase;
import com.espacio.backend.scheduling.application.port.in.ListTimeSlotsUseCase;
import com.espacio.backend.scheduling.application.port.in.ScheduleVisitUseCase;
import com.espacio.backend.scheduling.domain.TimeSlot;
import com.espacio.backend.scheduling.domain.VisitRequest;
import jakarta.validation.Valid;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1")
public class VisitSchedulingController {

    private final CreateTimeSlotUseCase createTimeSlotUseCase;
    private final ListTimeSlotsUseCase listTimeSlotsUseCase;
    private final ScheduleVisitUseCase scheduleVisitUseCase;

    public VisitSchedulingController(
            CreateTimeSlotUseCase createTimeSlotUseCase,
            ListTimeSlotsUseCase listTimeSlotsUseCase,
            ScheduleVisitUseCase scheduleVisitUseCase
    ) {
        this.createTimeSlotUseCase = createTimeSlotUseCase;
        this.listTimeSlotsUseCase = listTimeSlotsUseCase;
        this.scheduleVisitUseCase = scheduleVisitUseCase;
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
            @RequestBody(required = false) CreateVisitRequestPayload body
    ) {
        UUID tenantId = tenantIdHeader != null
                ? tenantIdHeader
                : (body != null && body.tenantId() != null ? body.tenantId() : UUID.randomUUID());

        VisitRequest visit = scheduleVisitUseCase.acquireLockAndCreateVisit(timeSlotId, tenantId);
        return ResponseEntity.status(HttpStatus.CREATED).body(VisitRequestResponse.from(visit));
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
            UUID tenantId,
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
