package com.espacio.backend.shared.security;

import java.util.List;
import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties(prefix = "espacio.security")
public record BackendSecurityProperties(boolean swaggerPublic, Cors cors) {

    public BackendSecurityProperties {
        if (cors == null) {
            cors = new Cors(List.of("http://localhost:3000", "http://localhost:4321", "http://localhost:5173"));
        }
    }

    public record Cors(List<String> allowedOrigins) {
        public Cors {
            if (allowedOrigins == null || allowedOrigins.isEmpty()) {
                allowedOrigins = List.of("http://localhost:3000", "http://localhost:4321", "http://localhost:5173");
            }
        }
    }
}
