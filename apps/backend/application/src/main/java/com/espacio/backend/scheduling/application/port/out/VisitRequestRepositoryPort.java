package com.espacio.backend.scheduling.application.port.out;

import com.espacio.backend.scheduling.domain.VisitRequest;

public interface VisitRequestRepositoryPort {

    VisitRequest save(VisitRequest visitRequest);
}
