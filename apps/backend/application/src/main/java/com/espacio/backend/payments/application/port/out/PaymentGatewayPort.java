package com.espacio.backend.payments.application.port.out;

import java.util.UUID;

/**
 * Provider-agnostic outbound port for hosted deposit checkout and 100% refunds.
 * Must remain free of Stripe SDK types so payment providers can be swapped without touching application/domain.
 */
public interface PaymentGatewayPort {

    CheckoutSessionResult createCheckoutSession(CreateCheckoutCommand command);

    RefundResult refundPayment(RefundCommand command);

    record CreateCheckoutCommand(
            UUID visitId,
            UUID propertyId,
            String tenantId,
            long amountCents,
            String currency,
            String successUrl,
            String cancelUrl,
            String idempotencyKey
    ) {}

    record CheckoutSessionResult(
            String checkoutSessionId,
            String checkoutUrl
    ) {}

    record RefundCommand(
            UUID visitId,
            String paymentIntentId,
            String reason,
            String idempotencyKey
    ) {}

    record RefundResult(
            String refundId,
            String status
    ) {}
}
