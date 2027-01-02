package com.espacio.backend.payments.infrastructure.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties(prefix = "espacio.payments.stripe")
public record StripeProperties(
        String secretKey,
        String webhookSecret,
        long depositAmountCents,
        String currency,
        String successUrl,
        String cancelUrl
) {
    public StripeProperties {
        if (depositAmountCents <= 0) {
            depositAmountCents = 500L; // Fixed $5.00 USD AttendanceDeposit
        }
        if (currency == null || currency.isBlank()) {
            currency = "USD";
        }
        if (successUrl == null || successUrl.isBlank()) {
            successUrl = "http://localhost:5173/visits/payment-success?session_id={CHECKOUT_SESSION_ID}";
        }
        if (cancelUrl == null || cancelUrl.isBlank()) {
            cancelUrl = "http://localhost:5173/visits/payment-cancel";
        }
    }

    public boolean isSecretKeyConfigured() {
        return secretKey != null && !secretKey.isBlank();
    }

    public boolean isWebhookSecretConfigured() {
        return webhookSecret != null && !webhookSecret.isBlank();
    }
}
