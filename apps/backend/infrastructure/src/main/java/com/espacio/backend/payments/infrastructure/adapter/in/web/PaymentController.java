package com.espacio.backend.payments.infrastructure.adapter.in.web;

import com.espacio.backend.payments.application.port.in.CreateDepositCheckoutUseCase;
import com.espacio.backend.payments.application.port.in.RefundDepositUseCase;
import com.espacio.backend.payments.domain.AttendanceDeposit;
import com.espacio.backend.shared.security.AuthenticatedUserResolver;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import java.time.Instant;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Inbound REST adapter for creating Stripe Checkout sessions and triggering 100% refunds.
 * Deposit amount is never accepted from the client; it is enforced server-side.
 */
@RestController
@RequestMapping("/api/v1/payments")
public class PaymentController {

    private final CreateDepositCheckoutUseCase createDepositCheckoutUseCase;
    private final RefundDepositUseCase refundDepositUseCase;

    public PaymentController(
            CreateDepositCheckoutUseCase createDepositCheckoutUseCase,
            RefundDepositUseCase refundDepositUseCase
    ) {
        this.createDepositCheckoutUseCase = createDepositCheckoutUseCase;
        this.refundDepositUseCase = refundDepositUseCase;
    }

    @PostMapping("/checkout")
    public ResponseEntity<CheckoutResponse> createCheckout(
            @RequestHeader(value = "X-User-Id", required = false) String headerUserId,
            @Valid @RequestBody CreateCheckoutPayload payload
    ) {
        String actorId = AuthenticatedUserResolver.resolveActorId(headerUserId, "tenant-actor");
        CreateDepositCheckoutUseCase.CreateCheckoutResult result = createDepositCheckoutUseCase.createCheckout(
                new CreateDepositCheckoutUseCase.CreateCheckoutRequest(
                        payload.visitId(),
                        actorId,
                        payload.successUrl(),
                        payload.cancelUrl()
                )
        );
        return ResponseEntity.status(HttpStatus.CREATED).body(new CheckoutResponse(
                result.depositId(),
                result.visitId(),
                result.checkoutSessionId(),
                result.checkoutUrl(),
                result.amountCents(),
                result.currency(),
                result.status()
        ));
    }

    @PostMapping("/{visitId}/refund")
    public ResponseEntity<RefundResponse> refundDeposit(
            @PathVariable UUID visitId,
            @RequestHeader(value = "X-User-Id", required = false) String headerUserId,
            @RequestBody(required = false) RefundPayload payload
    ) {
        String actorId = AuthenticatedUserResolver.resolveActorId(headerUserId, "system-actor");
        String reason = (payload != null && payload.reason() != null && !payload.reason().isBlank())
                ? payload.reason()
                : "CHECK_IN";
        AttendanceDeposit deposit = refundDepositUseCase.refundDeposit(
                new RefundDepositUseCase.RefundDepositCommand(visitId, actorId, reason)
        );
        return ResponseEntity.ok(RefundResponse.from(deposit));
    }

    public record CreateCheckoutPayload(
            @NotNull UUID visitId,
            String successUrl,
            String cancelUrl
    ) {}

    public record CheckoutResponse(
            UUID depositId,
            UUID visitId,
            String checkoutSessionId,
            String checkoutUrl,
            long amountCents,
            String currency,
            String status
    ) {}

    public record RefundPayload(String reason) {}

    public record RefundResponse(
            UUID depositId,
            UUID visitId,
            String status,
            String paymentIntentId,
            String refundId,
            long amountCents,
            String currency,
            Instant settledAt
    ) {
        static RefundResponse from(AttendanceDeposit deposit) {
            return new RefundResponse(
                    deposit.escrowAccountId(),
                    deposit.visitId(),
                    deposit.status().name(),
                    deposit.paymentIntentId(),
                    deposit.refundId(),
                    deposit.amountCents(),
                    deposit.currency(),
                    deposit.settledAt()
            );
        }
    }
}
