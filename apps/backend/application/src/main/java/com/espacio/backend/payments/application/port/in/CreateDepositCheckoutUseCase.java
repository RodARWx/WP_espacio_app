package com.espacio.backend.payments.application.port.in;

import java.util.UUID;

public interface CreateDepositCheckoutUseCase {

    CreateCheckoutResult createCheckout(CreateCheckoutRequest request);

    record CreateCheckoutRequest(
            UUID visitId,
            String actorId,
            String successUrl,
            String cancelUrl
    ) {}

    record CreateCheckoutResult(
            UUID depositId,
            UUID visitId,
            String checkoutSessionId,
            String checkoutUrl,
            long amountCents,
            String currency,
            String status
    ) {}
}
