package com.espacio.backend.scheduling.lock;

public interface TimeSlotLockPort {

    /**
     * Atomically acquires the 10-minute (600s) lock using SET NX EX semantics.
     *
     * @return true if this caller won the lock, false if already held by another session
     */
    boolean tryAcquire(TimeSlotLockKey key, String holderToken);

    /**
     * Releases the lock only if it is currently owned by holderToken.
     */
    boolean release(TimeSlotLockKey key, String holderToken);
}
