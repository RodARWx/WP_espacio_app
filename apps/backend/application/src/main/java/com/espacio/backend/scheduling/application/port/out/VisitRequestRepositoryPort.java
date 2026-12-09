package com.espacio.backend.scheduling.application.port.out;

import com.espacio.backend.scheduling.domain.VisitRequest;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

/**
 * Outbound persistence port for VisitRequest aggregate.
 * Physical DELETE is prohibited; soft-delete is performed via VisitRequest.softDelete and save().
 */
public interface VisitRequestRepositoryPort {
    Optional<VisitRequest> findById(UUID visitId);
    List<VisitRequest> findAllActive();
    List<VisitRequest> findByPropertyIdActive(UUID propertyId);
    VisitRequest save(VisitRequest visitRequest);
}
