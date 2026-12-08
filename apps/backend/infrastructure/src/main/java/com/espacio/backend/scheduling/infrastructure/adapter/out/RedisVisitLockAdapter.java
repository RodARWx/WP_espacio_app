package com.espacio.backend.scheduling.infrastructure.adapter.out;

import com.espacio.backend.scheduling.application.port.out.VisitLockPort;
import com.espacio.backend.scheduling.lock.TimeSlotLockKey;
import com.espacio.backend.scheduling.lock.TimeSlotLockPolicy;
import com.espacio.backend.scheduling.lock.TimeSlotLockPort;
import java.time.LocalDate;
import java.util.Objects;
import java.util.UUID;

public class RedisVisitLockAdapter implements VisitLockPort {

    private final TimeSlotLockPort timeSlotLockPort;

    public RedisVisitLockAdapter(TimeSlotLockPort timeSlotLockPort) {
        this.timeSlotLockPort = Objects.requireNonNull(timeSlotLockPort, "timeSlotLockPort is required");
    }

    @Override
    public boolean tryAcquire(UUID propertyId, LocalDate date, String slot, String holderToken) {
        return timeSlotLockPort.tryAcquire(new TimeSlotLockKey(propertyId, date, slot), holderToken);
    }

    @Override
    public int lockTtlMinutes() {
        return TimeSlotLockPolicy.TTL_MINUTES;
    }

    @Override
    public long lockTtlSeconds() {
        return TimeSlotLockPolicy.TTL_SECONDS;
    }

    @Override
    public String buildLockKey(UUID propertyId, LocalDate date, String slot) {
        return new TimeSlotLockKey(propertyId, date, slot).asRedisKey();
    }
}
