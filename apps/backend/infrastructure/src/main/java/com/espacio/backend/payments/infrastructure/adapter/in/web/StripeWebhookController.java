package com.espacio.backend.payments.infrastructure.adapter.in.web;

import com.espacio.backend.payments.application.port.in.HandlePaymentWebhookUseCase;
import com.espacio.backend.payments.infrastructure.config.StripeProperties;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.stripe.exception.SignatureVerificationException;
import com.stripe.model.Event;
import com.stripe.net.Webhook;
import java.util.Map;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Inbound adapter receiving Stripe signed webhooks.
 * Reads the exact raw JSON body before any Jackson deserialization so HMAC-SHA256 verification succeeds.
 */
@RestController
@RequestMapping("/api/v1/webhooks")
public class StripeWebhookController {

    private static final Logger log = LoggerFactory.getLogger(StripeWebhookController.class);

    private final HandlePaymentWebhookUseCase handlePaymentWebhookUseCase;
    private final StripeProperties stripeProperties;
    private final ObjectMapper objectMapper;

    public StripeWebhookController(
            HandlePaymentWebhookUseCase handlePaymentWebhookUseCase,
            StripeProperties stripeProperties,
            ObjectMapper objectMapper
    ) {
        this.handlePaymentWebhookUseCase = handlePaymentWebhookUseCase;
        this.stripeProperties = stripeProperties;
        this.objectMapper = objectMapper;
    }

    @PostMapping("/stripe")
    public ResponseEntity<Map<String, Object>> handleStripeWebhook(
            @RequestBody String rawPayload,
            @RequestHeader(value = "Stripe-Signature", required = false) String sigHeader
    ) {
        if (!stripeProperties.isWebhookSecretConfigured()) {
            log.warn("Stripe webhook rejected: STRIPE_WEBHOOK_SECRET is not configured");
            return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE)
                    .body(Map.of("error", "STRIPE_WEBHOOK_NOT_CONFIGURED"));
        }
        if (sigHeader == null || sigHeader.isBlank()) {
            return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                    .body(Map.of("error", "MISSING_STRIPE_SIGNATURE"));
        }

        Event event;
        try {
            event = Webhook.constructEvent(rawPayload, sigHeader, stripeProperties.webhookSecret());
        } catch (SignatureVerificationException ex) {
            log.warn("Stripe webhook signature verification failed: {}", ex.getMessage());
            return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                    .body(Map.of("error", "INVALID_STRIPE_SIGNATURE"));
        }

        return dispatchEvent(event, rawPayload);
    }

    private ResponseEntity<Map<String, Object>> dispatchEvent(Event event, String rawPayload) {
        try {
            JsonNode root = objectMapper.readTree(rawPayload);
            JsonNode obj = root.path("data").path("object");
            String eventType = event.getType();

            if ("checkout.session.completed".equals(eventType)) {
                String sessionId = textOrNull(obj, "id");
                String paymentIntentId = textOrNull(obj, "payment_intent");
                UUID visitId = parseVisitId(obj);

                HandlePaymentWebhookUseCase.WebhookOutcome outcome =
                        handlePaymentWebhookUseCase.handleCheckoutCompleted(sessionId, paymentIntentId, visitId);
                log.info("E2E_TX action=STRIPE_WEBHOOK event={} session_id={} outcome={}", eventType, sessionId, outcome);
                return ResponseEntity.ok(Map.of("received", true, "outcome", outcome.name()));
            }

            if ("charge.refunded".equals(eventType)) {
                String paymentIntentId = textOrNull(obj, "payment_intent");
                String refundId = extractFirstRefundId(obj);

                HandlePaymentWebhookUseCase.WebhookOutcome outcome =
                        handlePaymentWebhookUseCase.handleChargeRefunded(paymentIntentId, refundId);
                log.info("E2E_TX action=STRIPE_WEBHOOK event={} payment_intent_id={} outcome={}", eventType, paymentIntentId, outcome);
                return ResponseEntity.ok(Map.of("received", true, "outcome", outcome.name()));
            }

            return ResponseEntity.ok(Map.of("received", true, "outcome", "EVENT_IGNORED"));
        } catch (Exception ex) {
            log.error("Failed to process verified Stripe webhook event type={}", event.getType(), ex);
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR)
                    .body(Map.of("error", "WEBHOOK_PROCESSING_ERROR"));
        }
    }

    private static String textOrNull(JsonNode node, String field) {
        JsonNode value = node.path(field);
        if (value.isMissingNode() || value.isNull()) {
            return null;
        }
        String text = value.asText();
        return text == null || text.isBlank() ? null : text;
    }

    private static UUID parseVisitId(JsonNode obj) {
        String candidate = textOrNull(obj, "client_reference_id");
        if (candidate == null) {
            candidate = textOrNull(obj.path("metadata"), "visitId");
        }
        if (candidate == null) {
            return null;
        }
        try {
            return UUID.fromString(candidate);
        } catch (IllegalArgumentException ex) {
            return null;
        }
    }

    private static String extractFirstRefundId(JsonNode chargeObj) {
        JsonNode data = chargeObj.path("refunds").path("data");
        if (data.isArray() && !data.isEmpty()) {
            return textOrNull(data.get(0), "id");
        }
        return null;
    }
}
