package com.espacio.backend.scheduling.lock;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.time.Duration;
import java.time.LocalDate;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.CyclicBarrier;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.atomic.AtomicInteger;
import org.junit.jupiter.api.Test;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.core.ValueOperations;

class RedisTimeSlotLockConcurrencyTest {

    @Test
    void keyFormatMatchesCanonicalSchemaAndUsesExact600SecondsTtl() {
        UUID spaceId = UUID.fromString("550e8400-e29b-41d4-a716-446655440000");
        LocalDate date = LocalDate.of(2026, 12, 1);
        TimeSlotLockKey key = new TimeSlotLockKey(spaceId, date, "1000-1030");

        assertEquals(
                "lock:timeslot:550e8400-e29b-41d4-a716-446655440000:2026-12-01:1000-1030",
                key.asRedisKey()
        );
        assertEquals(600L, TimeSlotLockPolicy.TTL_SECONDS);
        assertEquals(Duration.ofSeconds(600), TimeSlotLockPolicy.LOCK_TTL);
    }

    @Test
    @SuppressWarnings("unchecked")
    void twoSimultaneousAcquiresYieldExactlyOneWinnerWithAtomicSetNxEx600() throws Exception {
        ConcurrentHashMap<String, String> atomicStore = new ConcurrentHashMap<>();
        StringRedisTemplate redisTemplate = mock(StringRedisTemplate.class);
        ValueOperations<String, String> valueOps = mock(ValueOperations.class);
        when(redisTemplate.opsForValue()).thenReturn(valueOps);
        when(valueOps.setIfAbsent(anyString(), anyString(), any(Duration.class)))
                .thenAnswer(invocation -> {
                    String k = invocation.getArgument(0);
                    String v = invocation.getArgument(1);
                    Duration ttl = invocation.getArgument(2);
                    assertEquals(Duration.ofSeconds(600), ttl, "TTL must be exactly 600 seconds");
                    return atomicStore.putIfAbsent(k, v) == null;
                });

        TimeSlotLockPort lockPort = new RedisTimeSlotLockAdapter(redisTemplate);
        TimeSlotLockKey key = new TimeSlotLockKey(
                UUID.fromString("550e8400-e29b-41d4-a716-446655440000"),
                LocalDate.of(2026, 12, 1),
                "1400-1430"
        );

        CyclicBarrier startGate = new CyclicBarrier(2);
        CountDownLatch doneLatch = new CountDownLatch(2);
        AtomicInteger winners = new AtomicInteger(0);

        try (ExecutorService pool = Executors.newFixedThreadPool(2)) {
            Future<Boolean> tenantA = pool.submit(() -> {
                try {
                    startGate.await();
                    boolean won = lockPort.tryAcquire(key, "tenant-A:visit-1");
                    if (won) {
                        winners.incrementAndGet();
                    }
                    return won;
                } finally {
                    doneLatch.countDown();
                }
            });

            Future<Boolean> tenantB = pool.submit(() -> {
                try {
                    startGate.await();
                    boolean won = lockPort.tryAcquire(key, "tenant-B:visit-2");
                    if (won) {
                        winners.incrementAndGet();
                    }
                    return won;
                } finally {
                    doneLatch.countDown();
                }
            });

            doneLatch.await();
            boolean aWon = tenantA.get();
            boolean bWon = tenantB.get();

            assertEquals(1, winners.get(), "Exactly one concurrent caller must acquire the lock");
            assertTrue(aWon ^ bWon, "One caller must win and the other must lose");
            assertFalse(lockPort.tryAcquire(key, "tenant-C:visit-3"), "Third caller must be rejected while locked");
        }

        verify(valueOps).setIfAbsent(key.asRedisKey(), "tenant-A:visit-1", Duration.ofSeconds(600));
        verify(valueOps).setIfAbsent(key.asRedisKey(), "tenant-B:visit-2", Duration.ofSeconds(600));
    }
}
