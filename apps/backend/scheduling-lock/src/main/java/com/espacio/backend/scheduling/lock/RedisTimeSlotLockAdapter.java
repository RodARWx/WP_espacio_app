package com.espacio.backend.scheduling.lock;

import java.util.Collections;
import java.util.Objects;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.core.script.DefaultRedisScript;

public final class RedisTimeSlotLockAdapter implements TimeSlotLockPort {

    private static final DefaultRedisScript<Long> COMPARE_AND_DELETE_SCRIPT = new DefaultRedisScript<>(
            "if redis.call('get', KEYS[1]) == ARGV[1] then return redis.call('del', KEYS[1]) else return 0 end",
            Long.class
    );

    private final StringRedisTemplate redisTemplate;

    public RedisTimeSlotLockAdapter(StringRedisTemplate redisTemplate) {
        this.redisTemplate = Objects.requireNonNull(redisTemplate, "redisTemplate is required");
    }

    @Override
    public boolean tryAcquire(TimeSlotLockKey key, String holderToken) {
        Objects.requireNonNull(key, "key is required");
        Objects.requireNonNull(holderToken, "holderToken is required");
        Boolean acquired = redisTemplate.opsForValue().setIfAbsent(
                key.asRedisKey(),
                holderToken,
                TimeSlotLockPolicy.LOCK_TTL
        );
        return Boolean.TRUE.equals(acquired);
    }

    @Override
    public boolean release(TimeSlotLockKey key, String holderToken) {
        Objects.requireNonNull(key, "key is required");
        Objects.requireNonNull(holderToken, "holderToken is required");
        Long deleted = redisTemplate.execute(
                COMPARE_AND_DELETE_SCRIPT,
                Collections.singletonList(key.asRedisKey()),
                holderToken
        );
        return deleted != null && deleted == 1L;
    }
}
