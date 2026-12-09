package com.espacio.gateway;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.reactive.server.SecurityMockServerConfigurers.mockJwt;
import static org.springframework.security.test.web.reactive.server.SecurityMockServerConfigurers.springSecurity;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.ApplicationContext;
import org.springframework.http.HttpStatus;
import org.springframework.test.web.reactive.server.WebTestClient;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.MOCK)
class ApiGatewaySecurityIntegrationTest {

    @Autowired
    private ApplicationContext context;

    private WebTestClient webTestClient;

    @BeforeEach
    void setUp() {
        this.webTestClient = WebTestClient.bindToApplicationContext(context)
                .apply(springSecurity())
                .configureClient()
                .build();
    }

    @Test
    void protectedEndpointRejectsAnonymousRequestsWith401() {
        webTestClient.get()
                .uri("/api/v1/properties")
                .exchange()
                .expectStatus().isUnauthorized();

        webTestClient.post()
                .uri("/api/v1/visit-requests")
                .exchange()
                .expectStatus().isUnauthorized();
    }

    @Test
    void actuatorHealthIsPublicWithoutJwt() {
        webTestClient.get()
                .uri("/actuator/health")
                .exchange()
                .expectStatus().isOk();
    }

    @Test
    void publicListingsAndStripeWebhookBypassJwtGate() {
        webTestClient.get()
                .uri("/api/v1/public/listings/qr-001")
                .exchange()
                .expectStatus().value(status -> assertThat(status).isNotIn(
                        HttpStatus.UNAUTHORIZED.value(),
                        HttpStatus.FORBIDDEN.value()
                ));

        webTestClient.post()
                .uri("/api/v1/webhooks/stripe")
                .exchange()
                .expectStatus().value(status -> assertThat(status).isNotIn(
                        HttpStatus.UNAUTHORIZED.value(),
                        HttpStatus.FORBIDDEN.value()
                ));
    }

    @Test
    void protectedEndpointPassesSecurityFilterWithValidJwt() {
        webTestClient.mutateWith(mockJwt().jwt(jwt -> jwt
                        .claim("preferred_username", "qa-visitor")
                        .claim("scope", "openid profile email espacio:visitor")))
                .get()
                .uri("/api/v1/properties")
                .exchange()
                .expectStatus().value(status -> assertThat(status).isNotIn(
                        HttpStatus.UNAUTHORIZED.value(),
                        HttpStatus.FORBIDDEN.value()
                ));
    }
}
