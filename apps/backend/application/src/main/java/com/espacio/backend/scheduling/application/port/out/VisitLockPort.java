package com.espacio.backend.scheduling.application.port.out;

import java.time.LocalDate;
import java.util.UUID;

public interface VisitLockPort {

    boolean tryAcquire(UUID propertyId, LocalDate date, String slot, String holderToken);

    int lockTtlMinutes();

    long lockTtlSeconds();

    String buildLockKey(UUID propertyId, LocalDate date, String slot);
}
