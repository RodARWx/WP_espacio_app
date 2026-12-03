package com.espacio.backend.catalog.infrastructure.config;

import com.espacio.backend.catalog.application.port.out.PropertyRepositoryPort;
import com.espacio.backend.catalog.application.service.CatalogApplicationService;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
public class CatalogUseCaseConfig {

    @Bean
    public CatalogApplicationService catalogApplicationService(PropertyRepositoryPort propertyRepositoryPort) {
        return new CatalogApplicationService(propertyRepositoryPort);
    }
}
