package com.espacio.backend;

import static org.hamcrest.Matchers.is;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.espacio.backend.catalog.application.port.out.PropertyRepositoryPort;
import com.espacio.backend.catalog.domain.AccessSpecification;
import com.espacio.backend.catalog.domain.Property;
import com.espacio.backend.catalog.domain.PropertyStatus;
import com.espacio.backend.catalog.domain.RoomDimension;
import com.espacio.backend.scheduling.application.port.out.TimeSlotRepositoryPort;
import com.espacio.backend.scheduling.domain.TimeSlot;
import com.espacio.backend.scheduling.domain.TimeSlotStatus;
import java.time.Duration;
import java.time.LocalDate;
import java.util.Collections;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Primary;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.core.ValueOperations;
import org.springframework.data.redis.core.script.RedisScript;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;

@SpringBootTest
@AutoConfigureMockMvc
class VisitSchedulingControllerTest {

    @TestConfiguration
    static class MockRedisConfig {

        @Bean
        @Primary
        @SuppressWarnings("unchecked")
        StringRedisTemplate testStringRedisTemplate() {
            ConcurrentHashMap<String, String> atomicRedis = new ConcurrentHashMap<>();
            StringRedisTemplate redisTemplate = mock(StringRedisTemplate.class);
            ValueOperations<String, String> valueOps = mock(ValueOperations.class);

            when(redisTemplate.opsForValue()).thenReturn(valueOps);
            when(valueOps.setIfAbsent(anyString(), anyString(), any(Duration.class)))
                    .thenAnswer(invocation -> {
                        String key = invocation.getArgument(0);
                        String holder = invocation.getArgument(1);
                        Duration ttl = invocation.getArgument(2);
                        if (ttl.toSeconds() != 600L) {
                            throw new IllegalArgumentException("Expected 600s TTL");
                        }
                        return atomicRedis.putIfAbsent(key, holder) == null;
                    });
            when(redisTemplate.execute(any(RedisScript.class), any(), anyString()))
                    .thenAnswer(invocation -> {
                        java.util.List<String> keys = invocation.getArgument(1);
                        String holder = invocation.getArgument(2);
                        String key = keys.get(0);
                        return atomicRedis.remove(key, holder) ? 1L : 0L;
                    });

            return redisTemplate;
        }
    }

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private TimeSlotRepositoryPort timeSlotRepositoryPort;

    @Autowired
    private PropertyRepositoryPort propertyRepositoryPort;

    @Test
    void createAndListTimeSlotsWorksEndToEnd() throws Exception {
        UUID propertyId = UUID.randomUUID();
        propertyRepositoryPort.save(new Property(
                propertyId,
                "landlord-1",
                "Slot Property",
                "Quito Norte",
                "COMMERCIAL_RETAIL",
                100_000L,
                List.of(new RoomDimension("Main", 5.0, 4.0, 3.0)),
                new AccessSpecification(1.0, 2.1, 0, true),
                PropertyStatus.AVAILABLE,
                null
        ));
        mockMvc.perform(post("/api/v1/properties/{propertyId}/time-slots", propertyId)
                        .with(jwt().authorities(new org.springframework.security.core.authority.SimpleGrantedAuthority("ROLE_LANDLORD")))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"date\":\"2027-01-08\",\"slot\":\"1000-1030\"}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.propertyId", is(propertyId.toString())))
                .andExpect(jsonPath("$.status", is("AVAILABLE")));

        mockMvc.perform(post("/api/v1/properties/{propertyId}/time-slots", propertyId)
                        .with(jwt().authorities(new org.springframework.security.core.authority.SimpleGrantedAuthority("ROLE_LANDLORD")))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"startTime\":\"2027-01-08T14:00:00Z\",\"endTime\":\"2027-01-08T14:30:00Z\"}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.slot", is("1400-1430")));

        mockMvc.perform(get("/api/v1/properties/{propertyId}/time-slots", propertyId)
                        .with(jwt()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].slot", is("1000-1030")));
    }

    @Test
    void firstVisitRequestAcquires10MinuteRedisLockAndSecondAttemptReturns409Conflict() throws Exception {
        UUID propertyId = UUID.randomUUID();
        UUID timeSlotId = UUID.randomUUID();
        propertyRepositoryPort.save(new Property(
                propertyId,
                "landlord-1",
                "Lock Property",
                "Quito Norte",
                "COMMERCIAL_RETAIL",
                100_000L,
                List.of(new RoomDimension("Main", 5.0, 4.0, 3.0)),
                new AccessSpecification(1.0, 2.1, 0, true),
                PropertyStatus.AVAILABLE,
                null
        ));
        TimeSlot slot = new TimeSlot(
                timeSlotId,
                propertyId,
                LocalDate.of(2027, 1, 9),
                "1400-1430",
                TimeSlotStatus.AVAILABLE
        );
        timeSlotRepositoryPort.save(slot);

        UUID tenantA = UUID.randomUUID();
        UUID tenantB = UUID.randomUUID();

        mockMvc.perform(post("/api/v1/time-slots/{timeSlotId}/visit-requests", timeSlotId)
                        .with(jwt().authorities(new org.springframework.security.core.authority.SimpleGrantedAuthority("ROLE_TENANT")))
                        .header("X-Tenant-ID", tenantA.toString()))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.timeSlotId", is(timeSlotId.toString())))
                .andExpect(jsonPath("$.tenantId", is(tenantA.toString())))
                .andExpect(jsonPath("$.status", is("PENDING_PAYMENT")))
                .andExpect(jsonPath("$.lockTtlMinutes", is(10)))
                .andExpect(jsonPath("$.lockKey", is("lock:timeslot:" + propertyId + ":2027-01-09:1400-1430")));

        mockMvc.perform(post("/api/v1/time-slots/{timeSlotId}/visit-requests", timeSlotId)
                        .with(jwt().authorities(new org.springframework.security.core.authority.SimpleGrantedAuthority("ROLE_TENANT")))
                        .header("X-Tenant-ID", tenantB.toString()))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.errorCode", is("INV_03_SLOT_LOCKED")));
    }
}
