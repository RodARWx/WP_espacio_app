package com.espacio.backend.payments.application.service;

import com.espacio.backend.catalog.domain.DomainInvariantException;
import com.espacio.backend.payments.application.port.in.CreateDepositCheckoutUseCase;
import com.espacio.backend.payments.application.port.in.HandlePaymentWebhookUseCase;
import com.espacio.backend.payments.application.port.in.RefundDepositUseCase;
import com.espacio.backend.payments.application.port.out.AttendanceDepositRepositoryPort;
import com.espacio.backend.payments.application.port.out.PaymentGatewayPort;
import com.espacio.backend.payments.domain.AttendanceDeposit;
import com.espacio.backend.payments.domain.AttendanceDepositStatus;
import com.espacio.backend.scheduling.application.port.out.VisitRequestRepositoryPort;
import com.espacio.backend.scheduling.domain.VisitRequest;
import com.espacio.backend.scheduling.domain.VisitStatus;
import com.espacio.backend.shared.application.port.out.DomainAuditLogPort;
import java.time.Instant;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.UUID;

/**
 * Application service orchestrating AttendanceDeposit checkout, webhook confirmation,
 * idempotent duplicate handling, late-payment refund protection, and 100% refunds (INV-04).
 */
public class PaymentApplicationService
        implements CreateDepositCheckoutUseCase, HandlePaymentWebhookUseCase, RefundDepositUseCase {

    private static final String AGGREGATE_TYPE = "AttendanceDeposit";
    private static final String SYSTEM_ACTOR = "stripe-webhook";

    private final AttendanceDepositRepositoryPort depositRepositoryPort;
    private final VisitRequestRepositoryPort visitRequestRepositoryPort;
    private final PaymentGatewayPort paymentGatewayPort;
    private final DomainAuditLogPort domainAuditLogPort;
    private final long fixedDepositAmountCents;
    private final String currency;

    public PaymentApplicationService(
            AttendanceDepositRepositoryPort depositRepositoryPort,
            VisitRequestRepositoryPort visitRequestRepositoryPort,
            PaymentGatewayPort paymentGatewayPort,
            DomainAuditLogPort domainAuditLogPort,
            long fixedDepositAmountCents,
            String currency
    ) {
        this.depositRepositoryPort = Objects.requireNonNull(depositRepositoryPort, "depositRepositoryPort is required");
        this.visitRequestRepositoryPort = Objects.requireNonNull(visitRequestRepositoryPort, "visitRequestRepositoryPort is required");
        this.paymentGatewayPort = Objects.requireNonNull(paymentGatewayPort, "paymentGatewayPort is required");
        this.domainAuditLogPort = Objects.requireNonNull(domainAuditLogPort, "domainAuditLogPort is required");
        if (fixedDepositAmountCents <= 0) {
            throw new IllegalArgumentException("fixedDepositAmountCents must be positive");
        }
        this.fixedDepositAmountCents = fixedDepositAmountCents;
        this.currency = (currency == null || currency.isBlank()) ? AttendanceDeposit.DEFAULT_CURRENCY : currency.toUpperCase();
    }

    @Override
    public CreateCheckoutResult createCheckout(CreateCheckoutRequest request) {
        Objects.requireNonNull(request, "request is required");
        Objects.requireNonNull(request.visitId(), "visitId is required");

        VisitRequest visit = visitRequestRepositoryPort.findById(request.visitId())
                .orElseThrow(() -> new DomainInvariantException("VISIT_NOT_FOUND", "VisitRequest not found: " + request.visitId()));

        if (visit.status() != VisitStatus.PENDING_PAYMENT) {
            throw new DomainInvariantException(
                    "INVALID_VISIT_STATUS_FOR_PAYMENT",
                    "Deposit checkout requires VisitRequest in PENDING_PAYMENT, current status: " + visit.status()
            );
        }

        Optional<AttendanceDeposit> existingOpt = depositRepositoryPort.findByVisitId(visit.visitId());
        if (existingOpt.isPresent() && existingOpt.get().isPaidOrRefunded()) {
            throw new DomainInvariantException(
                    "DEPOSIT_ALREADY_PAID",
                    "AttendanceDeposit is already settled for visit: " + visit.visitId()
            );
        }

        // Amount is always fixed server-side; client payloads cannot override it.
        PaymentGatewayPort.CheckoutSessionResult session = paymentGatewayPort.createCheckoutSession(
                new PaymentGatewayPort.CreateCheckoutCommand(
                        visit.visitId(),
                        visit.propertyId(),
                        visit.tenantId(),
                        fixedDepositAmountCents,
                        currency,
                        request.successUrl(),
                        request.cancelUrl(),
                        AttendanceDeposit.checkoutIdempotencyKey(visit.visitId())
                )
        );

        Instant now = Instant.now();
        AttendanceDeposit deposit;
        if (existingOpt.isPresent()) {
            deposit = existingOpt.get();
            deposit.updatePendingCheckoutSession(session.checkoutSessionId(), now);
        } else {
            deposit = AttendanceDeposit.createPending(
                    visit.visitId(),
                    visit.propertyId(),
                    null,
                    visit.tenantId(),
                    fixedDepositAmountCents,
                    currency,
                    session.checkoutSessionId(),
                    now
            );
        }

        AttendanceDeposit saved = depositRepositoryPort.save(deposit);
        domainAuditLogPort.append(
                AGGREGATE_TYPE,
                saved.escrowAccountId().toString(),
                "DEPOSIT_CHECKOUT_CREATED",
                request.actorId() == null ? visit.tenantId() : request.actorId(),
                Map.of(
                        "visitId", visit.visitId().toString(),
                        "checkoutSessionId", session.checkoutSessionId(),
                        "amountCents", fixedDepositAmountCents,
                        "currency", currency
                )
        );

        return new CreateCheckoutResult(
                saved.escrowAccountId(),
                saved.visitId(),
                saved.checkoutSessionId(),
                session.checkoutUrl(),
                saved.amountCents(),
                saved.currency(),
                saved.status().name()
        );
    }

    @Override
    public WebhookOutcome handleCheckoutCompleted(String checkoutSessionId, String paymentIntentId, UUID visitId) {
        Optional<AttendanceDeposit> depositOpt = findDeposit(checkoutSessionId, visitId);
        if (depositOpt.isEmpty()) {
            return WebhookOutcome.NOT_FOUND;
        }

        AttendanceDeposit deposit = depositOpt.get();
        if (deposit.isPaidOrRefunded()) {
            return WebhookOutcome.DUPLICATE_IGNORED;
        }

        Optional<VisitRequest> visitOpt = visitRequestRepositoryPort.findById(deposit.visitId());
        Instant now = Instant.now();
        deposit.markHeld(paymentIntentId, now);

        if (visitOpt.isEmpty() || isCancelledOrExpired(visitOpt.get().status())) {
            // Late payment race condition: never resurrect the slot, trigger automatic 100% refund.
            PaymentGatewayPort.RefundResult refund = paymentGatewayPort.refundPayment(
                    new PaymentGatewayPort.RefundCommand(
                            deposit.visitId(),
                            paymentIntentId,
                            "LATE_PAYMENT_AFTER_EXPIRY_OR_CANCELLATION",
                            AttendanceDeposit.refundIdempotencyKey(deposit.visitId())
                    )
            );
            deposit.markRefunded100(refund.refundId(), Instant.now());
            depositRepositoryPort.save(deposit);

            domainAuditLogPort.append(
                    AGGREGATE_TYPE,
                    deposit.escrowAccountId().toString(),
                    "DEPOSIT_AUTO_REFUNDED_LATE_PAYMENT",
                    SYSTEM_ACTOR,
                    Map.of(
                            "visitId", deposit.visitId().toString(),
                            "paymentIntentId", paymentIntentId,
                            "refundId", refund.refundId()
                    )
            );
            return WebhookOutcome.REFUNDED_LATE_PAYMENT;
        }

        VisitRequest visit = visitOpt.get();
        depositRepositoryPort.save(deposit);

        if (visit.status() == VisitStatus.PENDING_PAYMENT || visit.status() == VisitStatus.REQUESTED) {
            visit.updateScheduleOrStatus(null, null, VisitStatus.CONFIRMED, SYSTEM_ACTOR);
            visitRequestRepositoryPort.save(visit);
        }

        domainAuditLogPort.append(
                AGGREGATE_TYPE,
                deposit.escrowAccountId().toString(),
                "DEPOSIT_PAYMENT_CONFIRMED",
                SYSTEM_ACTOR,
                Map.of(
                        "visitId", deposit.visitId().toString(),
                        "checkoutSessionId", checkoutSessionId == null ? "" : checkoutSessionId,
                        "paymentIntentId", paymentIntentId
                )
        );
        return WebhookOutcome.CONFIRMED;
    }

    @Override
    public WebhookOutcome handleChargeRefunded(String paymentIntentId, String refundId) {
        if (paymentIntentId == null || paymentIntentId.isBlank()) {
            return WebhookOutcome.NOT_FOUND;
        }
        Optional<AttendanceDeposit> depositOpt = depositRepositoryPort.findByPaymentIntentId(paymentIntentId);
        if (depositOpt.isEmpty()) {
            return WebhookOutcome.NOT_FOUND;
        }

        AttendanceDeposit deposit = depositOpt.get();
        if (deposit.status() == AttendanceDepositStatus.REFUNDED_100) {
            return WebhookOutcome.DUPLICATE_IGNORED;
        }

        deposit.markRefunded100(refundId, Instant.now());
        depositRepositoryPort.save(deposit);

        domainAuditLogPort.append(
                AGGREGATE_TYPE,
                deposit.escrowAccountId().toString(),
                "DEPOSIT_REFUND_WEBHOOK_CONFIRMED",
                SYSTEM_ACTOR,
                Map.of(
                        "visitId", deposit.visitId().toString(),
                        "paymentIntentId", paymentIntentId,
                        "refundId", refundId == null ? "" : refundId
                )
        );
        return WebhookOutcome.CONFIRMED;
    }

    @Override
    public AttendanceDeposit refundDeposit(RefundDepositCommand command) {
        Objects.requireNonNull(command, "command is required");
        Objects.requireNonNull(command.visitId(), "visitId is required");

        AttendanceDeposit deposit = depositRepositoryPort.findByVisitId(command.visitId())
                .orElseThrow(() -> new DomainInvariantException(
                        "DEPOSIT_NOT_FOUND",
                        "AttendanceDeposit not found for visit: " + command.visitId()
                ));

        if (deposit.status() == AttendanceDepositStatus.REFUNDED_100) {
            return deposit;
        }

        if (deposit.status() != AttendanceDepositStatus.HELD || deposit.paymentIntentId() == null) {
            throw new DomainInvariantException(
                    "DEPOSIT_NOT_REFUNDABLE",
                    "Deposit cannot be refunded in status " + deposit.status() + " for visit " + command.visitId()
            );
        }

        String reason = (command.reason() == null || command.reason().isBlank()) ? "CHECK_IN" : command.reason();
        PaymentGatewayPort.RefundResult refund = paymentGatewayPort.refundPayment(
                new PaymentGatewayPort.RefundCommand(
                        deposit.visitId(),
                        deposit.paymentIntentId(),
                        reason,
                        AttendanceDeposit.refundIdempotencyKey(deposit.visitId())
                )
        );

        deposit.markRefunded100(refund.refundId(), Instant.now());
        AttendanceDeposit saved = depositRepositoryPort.save(deposit);

        visitRequestRepositoryPort.findById(command.visitId()).ifPresent(visit -> {
            if (visit.status() == VisitStatus.CONFIRMED && "CHECK_IN".equalsIgnoreCase(reason)) {
                visit.updateScheduleOrStatus(null, null, VisitStatus.CHECKED_IN, command.actorId());
                visitRequestRepositoryPort.save(visit);
            } else if (visit.status() == VisitStatus.CONFIRMED && "PROPERTY_CLOSURE".equalsIgnoreCase(reason)) {
                visit.updateScheduleOrStatus(null, null, VisitStatus.CANCELLED_BY_CLOSURE, command.actorId());
                visitRequestRepositoryPort.save(visit);
            }
        });

        domainAuditLogPort.append(
                AGGREGATE_TYPE,
                saved.escrowAccountId().toString(),
                "DEPOSIT_REFUNDED_100",
                command.actorId() == null ? "system-actor" : command.actorId(),
                Map.of(
                        "visitId", saved.visitId().toString(),
                        "paymentIntentId", saved.paymentIntentId(),
                        "refundId", refund.refundId(),
                        "reason", reason
                )
        );

        return saved;
    }

    private Optional<AttendanceDeposit> findDeposit(String checkoutSessionId, UUID visitId) {
        if (checkoutSessionId != null && !checkoutSessionId.isBlank()) {
            Optional<AttendanceDeposit> bySession = depositRepositoryPort.findByCheckoutSessionId(checkoutSessionId);
            if (bySession.isPresent()) {
                return bySession;
            }
        }
        if (visitId != null) {
            return depositRepositoryPort.findByVisitId(visitId);
        }
        return Optional.empty();
    }

    private static boolean isCancelledOrExpired(VisitStatus status) {
        return status == VisitStatus.EXPIRED
                || status == VisitStatus.CANCELLED_BY_TENANT
                || status == VisitStatus.CANCELLED_BY_LANDLORD
                || status == VisitStatus.CANCELLED_BY_CLOSURE
                || status == VisitStatus.LANDLORD_NO_SHOW
                || status == VisitStatus.DELETED;
    }
}
