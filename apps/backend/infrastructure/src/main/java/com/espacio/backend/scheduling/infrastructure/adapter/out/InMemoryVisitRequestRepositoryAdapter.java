package com.espacio.backend.scheduling.infrastructure.adapter.out;

import com.espacio.backend.scheduling.application.port.out.VisitRequestRepositoryPort;
import com.espacio.backend.scheduling.domain.VisitRequest;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import org.springframework.stereotype.Repository;

/**
 * Outbound VisitRequest repository adapter.
 * Physical DELETE is prohibited; soft-deleted visits are filtered out from active queries.
 */
@Repository
public class InMemoryVisitRequestRepositoryAdapter implements VisitRequestRepositoryPort {

    private final Map<UUID, VisitRequest> store = new ConcurrentHashMap<>();

    @Override
    public Optional<VisitRequest> findById(UUID visitId) {
        return Optional.ofNullable(store.get(visitId))
                .filter(v -> !v.isDeleted());
    }

    @Override
    public List<VisitRequest> findAllActive() {
        return store.values().stream()
                .filter(v -> !v.isDeleted())
                .toList();
    }

    @Override
    public List<VisitRequest> findByPropertyIdActive(UUID propertyId) {
        return store.values().stream()
                .filter(v -> !v.isDeleted() && v.propertyId().equals(propertyId))
                .toList();
    }

    @Override
    public VisitRequest save(VisitRequest visitRequest) {
        store.put(visitRequest.visitId(), visitRequest);
        return visitRequest;
    }
}
