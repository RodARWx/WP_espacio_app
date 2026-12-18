package com.espacio.gateway;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.espacio.gateway.config.GatewayCorsConfig;
import com.espacio.gateway.config.GatewayCorsProperties;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.cloud.gateway.route.Route;
import org.springframework.cloud.gateway.route.RouteLocator;
import org.springframework.http.HttpHeaders;
import org.springframework.test.web.reactive.server.WebTestClient;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
class ApiGatewayCorsIntegrationTest {

    @Autowired
    private WebTestClient webTestClient;

    @Autowired
    private RouteLocator routeLocator;

    @Test
    void blockedOriginReceivesHttp403() {
        webTestClient.options()
                .uri("/api/v1/properties")
                .header(HttpHeaders.ORIGIN, "https://malicious-origin.example.com")
                .header(HttpHeaders.ACCESS_CONTROL_REQUEST_METHOD, "GET")
                .exchange()
                .expectStatus().isForbidden();
    }

    @Test
    void localOriginIsRejectedInDefaultQaProfile() {
        webTestClient.options()
                .uri("/api/v1/properties")
                .header(HttpHeaders.ORIGIN, "http://localhost:5000")
                .header(HttpHeaders.ACCESS_CONTROL_REQUEST_METHOD, "GET")
                .exchange()
                .expectStatus().isForbidden();
    }

    @Test
    void documentedQaOriginIsAllowedWithExplicitMethodsAndHeaders() {
        webTestClient.options()
                .uri("/api/v1/properties")
                .header(HttpHeaders.ORIGIN, "https://qa.espacio.app")
                .header(HttpHeaders.ACCESS_CONTROL_REQUEST_METHOD, "POST")
                .header(HttpHeaders.ACCESS_CONTROL_REQUEST_HEADERS, "Authorization,Content-Type,Idempotency-Key,X-Correlation-ID")
                .exchange()
                .expectStatus().isOk()
                .expectHeader().valueEquals(HttpHeaders.ACCESS_CONTROL_ALLOW_ORIGIN, "https://qa.espacio.app")
                .expectHeader().valueEquals(HttpHeaders.ACCESS_CONTROL_ALLOW_CREDENTIALS, "true");
    }

    @Test
    void qaS3OriginIsAllowed() {
        webTestClient.options()
                .uri("/api/v1/visit-requests")
                .header(HttpHeaders.ORIGIN, "http://espacio-qa-shell.s3-website-us-east-1.amazonaws.com")
                .header(HttpHeaders.ACCESS_CONTROL_REQUEST_METHOD, "POST")
                .header(HttpHeaders.ACCESS_CONTROL_REQUEST_HEADERS, "Authorization,Content-Type")
                .exchange()
                .expectStatus().isOk()
                .expectHeader().valueEquals(
                        HttpHeaders.ACCESS_CONTROL_ALLOW_ORIGIN,
                        "http://espacio-qa-shell.s3-website-us-east-1.amazonaws.com"
                )
                .expectHeader().valueEquals(HttpHeaders.ACCESS_CONTROL_ALLOW_CREDENTIALS, "true");
    }

    @Test
    void wildcardOrInvalidSchemeCorsOriginIsRejectedOnStartup() {
        GatewayCorsConfig config = new GatewayCorsConfig();
        GatewayCorsProperties wildcardProps = new GatewayCorsProperties(
                List.of("*"),
                List.of("GET"),
                List.of("Authorization"),
                List.of(),
                true,
                3600
        );
        GatewayCorsProperties invalidSchemeProps = new GatewayCorsProperties(
                List.of("ftp://qa.espacio.app"),
                List.of("GET"),
                List.of("Authorization"),
                List.of(),
                true,
                3600
        );

        assertThatThrownBy(() -> config.corsWebFilter(wildcardProps))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("prohibited");
        assertThatThrownBy(() -> config.corsWebFilter(invalidSchemeProps))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("scheme");
    }

    @Test
    void gatewayExposesCatalogSchedulingAndPaymentRoutes() {
        List<String> routeIds = routeLocator.getRoutes()
                .map(Route::getId)
                .collectList()
                .block();

        assertThat(routeIds).containsExactlyInAnyOrder(
                "catalog-service",
                "scheduling-service",
                "payment-service"
        );
    }
}
