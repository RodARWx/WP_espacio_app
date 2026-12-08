package com.espacio.backend.scheduling.infrastructure.adapter.out;

import com.espacio.backend.scheduling.application.port.out.VisitRequestRepositoryPort;
import com.espacio.backend.scheduling.domain.VisitRequest;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import org.springframework.stereotype.Repository;

@Repository
public class InMemoryVisitRequestRepositoryAdapter implements VisitRequestRepositoryPort {

    private final Map<UUID, VisitRequest> store = new ConcurrentHashMap<>();

    @Override
    public VisitRequest save(VisitRequest visitRequest) {
        store.put(visitRequest.visitRequestId(), visitRequest);
        return visitRequest;
    }
}
