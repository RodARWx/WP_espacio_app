package com.espacio.backend;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.espacio.backend.catalog.application.port.in.ManagePropertyUseCase;
import com.espacio.backend.catalog.domain.AccessSpecification;
import com.espacio.backend.catalog.domain.Property;
import com.espacio.backend.catalog.domain.PropertyStatus;
import com.espacio.backend.catalog.domain.RoomDimension;
import com.espacio.backend.scheduling.application.port.in.ManageVisitRequestUseCase;
import com.espacio.backend.scheduling.domain.VisitRequest;
import com.espacio.backend.scheduling.domain.VisitStatus;
import com.espacio.backend.shared.application.port.out.DomainAuditLogPort;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;

@SpringBootTest
class AuditAndCrudIntegrationTest {

    @Autowired
    private ManagePropertyUseCase managePropertyUseCase;

    @Autowired
    private ManageVisitRequestUseCase manageVisitRequestUseCase;

    @Autowired
    private DomainAuditLogPort domainAuditLogPort;

    @Test
    void propertyAndVisitCrudMaintainAuditTrailAndLogicalSoftDelete() {
        Property createdProperty = managePropertyUseCase.createProperty(
                new ManagePropertyUseCase.CreatePropertyCommand(
                        "landlord-99",
                        "Showroom Cumbaya",
                        "Cumbaya",
                        "COMMERCIAL_RETAIL",
                        220_000L,
                        List.of(new RoomDimension("Main", 10.0, 6.0, 3.0)),
                        new AccessSpecification(1.2, 2.2, 0, true)
                )
        );
        assertEquals("landlord-99", createdProperty.audit().userId());
        assertNotNull(createdProperty.audit().createdAt());
        assertFalse(createdProperty.isDeleted());

        Instant start = Instant.now().plus(2, ChronoUnit.HOURS);
        Instant end = start.plus(1, ChronoUnit.HOURS);
        VisitRequest visit = manageVisitRequestUseCase.scheduleVisit(
                new ManageVisitRequestUseCase.ScheduleVisitCommand(
                        createdProperty.propertyId(),
                        "tenant-77",
                        "Ana Perez",
                        start,
                        end,
                        "Checking access door"
                )
        );
        assertEquals(VisitStatus.REQUESTED, visit.status());
        assertEquals("tenant-77", visit.audit().userId());

        VisitRequest deletedVisit = manageVisitRequestUseCase.softDeleteVisit(visit.visitId(), "tenant-77");
        assertTrue(deletedVisit.isDeleted());
        assertEquals(VisitStatus.DELETED, deletedVisit.status());
        assertNotNull(deletedVisit.audit().deletedAt());

        Property deletedProperty = managePropertyUseCase.softDeleteProperty(createdProperty.propertyId(), "landlord-99");
        assertTrue(deletedProperty.isDeleted());
        assertEquals(PropertyStatus.DELETED, deletedProperty.status());

        assertFalse(domainAuditLogPort.findActiveByAggregate("Property", createdProperty.propertyId().toString()).isEmpty());
        assertFalse(domainAuditLogPort.findActiveByAggregate("VisitRequest", visit.visitId().toString()).isEmpty());
    }
}
