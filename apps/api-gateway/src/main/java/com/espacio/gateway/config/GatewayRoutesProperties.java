package com.espacio.gateway.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties(prefix = "espacio.gateway.services")
public record GatewayRoutesProperties(
        String catalogUri,
        String schedulingUri,
        String paymentUri
) {}
