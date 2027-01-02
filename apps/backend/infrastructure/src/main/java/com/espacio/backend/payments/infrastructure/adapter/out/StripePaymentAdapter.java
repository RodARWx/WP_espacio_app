package com.espacio.backend.payments.infrastructure.adapter.out;

import com.espacio.backend.catalog.domain.DomainInvariantException;
import com.espacio.backend.payments.application.port.out.PaymentGatewayPort;
import com.espacio.backend.payments.infrastructure.config.StripeProperties;
import com.stripe.StripeClient;
import com.stripe.exception.StripeException;
import com.stripe.model.Refund;
import com.stripe.model.checkout.Session;
import com.stripe.net.RequestOptions;
import com.stripe.param.RefundCreateParams;
import com.stripe.param.checkout.SessionCreateParams;
import java.util.Locale;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;

/**
 * Outbound Stripe SDK adapter implementing PaymentGatewayPort.
 * All Stripe SDK dependencies are strictly isolated inside infrastructure.
 */
@Component
public class StripePaymentAdapter implements PaymentGatewayPort {

    private static final Logger log = LoggerFactory.getLogger(StripePaymentAdapter.class);

    private final StripeProperties stripeProperties;
    private volatile StripeClient stripeClient;

    public StripePaymentAdapter(StripeProperties stripeProperties) {
        this.stripeProperties = stripeProperties;
    }

    @Override
    public CheckoutSessionResult createCheckoutSession(CreateCheckoutCommand command) {
        StripeClient client = requireClient();

        String successUrl = (command.successUrl() == null || command.successUrl().isBlank())
                ? stripeProperties.successUrl()
                : command.successUrl();
        String cancelUrl = (command.cancelUrl() == null || command.cancelUrl().isBlank())
                ? stripeProperties.cancelUrl()
                : command.cancelUrl();

        SessionCreateParams params = SessionCreateParams.builder()
                .setMode(SessionCreateParams.Mode.PAYMENT)
                .setSuccessUrl(successUrl)
                .setCancelUrl(cancelUrl)
                .setClientReferenceId(command.visitId().toString())
                .putMetadata("visitId", command.visitId().toString())
                .putMetadata("propertyId", command.propertyId().toString())
                .putMetadata("tenantId", command.tenantId())
                .addLineItem(
                        SessionCreateParams.LineItem.builder()
                                .setQuantity(1L)
                                .setPriceData(
                                        SessionCreateParams.LineItem.PriceData.builder()
                                                .setCurrency(command.currency().toLowerCase(Locale.ROOT))
                                                .setUnitAmount(command.amountCents())
                                                .setProductData(
                                                        SessionCreateParams.LineItem.PriceData.ProductData.builder()
                                                                .setName("ESPACIO AttendanceDeposit")
                                                                .setDescription("Refundable deposit for property visit " + command.visitId())
                                                                .build()
                                                )
                                                .build()
                                )
                                .build()
                )
                .setPaymentIntentData(
                        SessionCreateParams.PaymentIntentData.builder()
                                .putMetadata("visitId", command.visitId().toString())
                                .putMetadata("propertyId", command.propertyId().toString())
                                .build()
                )
                .build();

        RequestOptions options = RequestOptions.builder()
                .setIdempotencyKey(command.idempotencyKey())
                .build();

        try {
            Session session = client.checkout().sessions().create(params, options);
            log.info("E2E_TX action=STRIPE_CHECKOUT_CREATED visit_id={} session_id={}", command.visitId(), session.getId());
            return new CheckoutSessionResult(session.getId(), session.getUrl());
        } catch (StripeException ex) {
            log.error("Stripe checkout creation failed for visit_id={} code={}", command.visitId(), ex.getCode(), ex);
            throw new DomainInvariantException("PAYMENT_GATEWAY_ERROR", "Stripe checkout session creation failed: " + ex.getMessage());
        }
    }

    @Override
    public RefundResult refundPayment(RefundCommand command) {
        StripeClient client = requireClient();

        RefundCreateParams params = RefundCreateParams.builder()
                .setPaymentIntent(command.paymentIntentId())
                .setReason(RefundCreateParams.Reason.REQUESTED_BY_CUSTOMER)
                .putMetadata("visitId", command.visitId().toString())
                .putMetadata("refundReason", command.reason() == null ? "CHECK_IN" : command.reason())
                .build();

        RequestOptions options = RequestOptions.builder()
                .setIdempotencyKey(command.idempotencyKey())
                .build();

        try {
            Refund refund = client.refunds().create(params, options);
            log.info(
                    "E2E_TX action=STRIPE_REFUND_CREATED visit_id={} payment_intent_id={} refund_id={} status={}",
                    command.visitId(),
                    command.paymentIntentId(),
                    refund.getId(),
                    refund.getStatus()
            );
            return new RefundResult(refund.getId(), refund.getStatus());
        } catch (StripeException ex) {
            log.error("Stripe refund failed for visit_id={} payment_intent_id={} code={}",
                    command.visitId(), command.paymentIntentId(), ex.getCode(), ex);
            throw new DomainInvariantException("PAYMENT_GATEWAY_ERROR", "Stripe refund failed: " + ex.getMessage());
        }
    }

    private StripeClient requireClient() {
        if (!stripeProperties.isSecretKeyConfigured()) {
            throw new DomainInvariantException(
                    "STRIPE_NOT_CONFIGURED",
                    "STRIPE_SECRET_KEY is not configured in this environment"
            );
        }
        StripeClient existing = this.stripeClient;
        if (existing != null) {
            return existing;
        }
        synchronized (this) {
            if (this.stripeClient == null) {
                this.stripeClient = new StripeClient(stripeProperties.secretKey());
            }
            return this.stripeClient;
        }
    }
}
