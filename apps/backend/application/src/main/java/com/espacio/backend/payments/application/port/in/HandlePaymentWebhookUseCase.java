package com.espacio.backend.payments.application.port.in;

import java.util.UUID;

public interface HandlePaymentWebhookUseCase {

    WebhookOutcome handleCheckoutCompleted(String checkoutSessionId, String paymentIntentId, UUID visitId);

    WebhookOutcome handleChargeRefunded(String paymentIntentId, String refundId);

    enum WebhookOutcome {
        CONFIRMED,
        DUPLICATE_IGNORED,
        REFUNDED_LATE_PAYMENT,
        NOT_FOUND
    }
}
