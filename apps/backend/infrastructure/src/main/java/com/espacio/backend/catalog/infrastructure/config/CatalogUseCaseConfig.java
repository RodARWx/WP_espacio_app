package com.espacio.backend.catalog.infrastructure.config;

import com.espacio.backend.catalog.application.port.out.PropertyRepositoryPort;
import com.espacio.backend.catalog.application.service.CatalogApplicationService;
import com.espacio.backend.shared.application.port.out.DomainAuditLogPort;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
public class CatalogUseCaseConfig {

    @Bean
    public CatalogApplicationService catalogApplicationService(
            PropertyRepositoryPort propertyRepositoryPort,
            DomainAuditLogPort domainAuditLogPort
    ) {
        return new CatalogApplicationService(propertyRepositoryPort, domainAuditLogPort);
    }
}
