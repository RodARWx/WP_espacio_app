package com.espacio.backend.scheduling.lock;

import java.time.Duration;

public final class TimeSlotLockPolicy {

    public static final String KEY_PREFIX = "lock:timeslot";
    public static final long TTL_SECONDS = 600L;
    public static final int TTL_MINUTES = 10;
    public static final Duration LOCK_TTL = Duration.ofSeconds(TTL_SECONDS);

    private TimeSlotLockPolicy() {}
}
