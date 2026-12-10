package com.espacio.backend.scheduling.infrastructure.config;

import com.espacio.backend.catalog.application.port.out.PropertyRepositoryPort;
import com.espacio.backend.scheduling.application.port.out.TimeSlotRepositoryPort;
import com.espacio.backend.scheduling.application.port.out.VisitLockPort;
import com.espacio.backend.scheduling.application.port.out.VisitRequestRepositoryPort;
import com.espacio.backend.scheduling.application.service.SchedulingApplicationService;
import com.espacio.backend.scheduling.infrastructure.adapter.out.RedisVisitLockAdapter;
import com.espacio.backend.scheduling.lock.RedisTimeSlotLockAdapter;
import com.espacio.backend.scheduling.lock.TimeSlotLockPort;
import com.espacio.backend.shared.application.port.out.DomainAuditLogPort;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.data.redis.core.StringRedisTemplate;

@Configuration
public class SchedulingUseCaseConfig {

    @Bean
    public TimeSlotLockPort timeSlotLockPort(StringRedisTemplate stringRedisTemplate) {
        return new RedisTimeSlotLockAdapter(stringRedisTemplate);
    }

    @Bean
    public VisitLockPort visitLockPort(TimeSlotLockPort timeSlotLockPort) {
        return new RedisVisitLockAdapter(timeSlotLockPort);
    }

    @Bean
    public SchedulingApplicationService schedulingApplicationService(
            TimeSlotRepositoryPort timeSlotRepositoryPort,
            VisitRequestRepositoryPort visitRequestRepositoryPort,
            VisitLockPort visitLockPort,
            PropertyRepositoryPort propertyRepositoryPort,
            DomainAuditLogPort domainAuditLogPort
    ) {
        return new SchedulingApplicationService(
                timeSlotRepositoryPort,
                visitRequestRepositoryPort,
                visitLockPort,
                propertyRepositoryPort,
                domainAuditLogPort
        );
    }
}
