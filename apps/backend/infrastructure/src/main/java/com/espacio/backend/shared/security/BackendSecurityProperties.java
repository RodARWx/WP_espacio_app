package com.espacio.backend.shared.security;

import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties(prefix = "espacio.security")
public record BackendSecurityProperties(boolean swaggerPublic) {}
