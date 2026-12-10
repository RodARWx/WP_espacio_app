package com.espacio.gateway.config;

import java.util.List;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.reactive.CorsWebFilter;
import org.springframework.web.cors.reactive.UrlBasedCorsConfigurationSource;

@Configuration
public class GatewayCorsConfig {

    private static final List<String> ALLOWED_SCHEMES = List.of("https://", "http://", "capacitor://", "app://");

    @Bean
    @Order(Ordered.HIGHEST_PRECEDENCE)
    public CorsWebFilter corsWebFilter(GatewayCorsProperties corsProperties) {
        List<String> validatedOrigins = validateAllowedOrigins(corsProperties.allowedOrigins());

        CorsConfiguration config = new CorsConfiguration();
        config.setAllowedOrigins(validatedOrigins);
        config.setAllowedMethods(corsProperties.allowedMethods());
        config.setAllowedHeaders(corsProperties.allowedHeaders());
        config.setExposedHeaders(corsProperties.exposedHeaders());
        config.setAllowCredentials(corsProperties.allowCredentials());
        config.setMaxAge(corsProperties.maxAgeSeconds());

        UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/**", config);
        return new CorsWebFilter(source);
    }

    static List<String> validateAllowedOrigins(List<String> origins) {
        if (origins == null
                || origins.isEmpty()
                || origins.stream().anyMatch(origin -> origin == null || origin.isBlank() || origin.contains("*"))) {
            throw new IllegalStateException("Wildcard or blank CORS origin is prohibited by ESPACIO security policy");
        }
        return origins.stream()
                .map(String::trim)
                .map(origin -> origin.endsWith("/") ? origin.substring(0, origin.length() - 1) : origin)
                .peek(origin -> {
                    boolean validScheme = ALLOWED_SCHEMES.stream().anyMatch(origin::startsWith);
                    if (!validScheme) {
                        throw new IllegalStateException("CORS origin must use an explicit allowed scheme: " + origin);
                    }
                })
                .toList();
    }
}
