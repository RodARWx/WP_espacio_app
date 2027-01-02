package com.espacio.backend.payments.domain;

import com.espacio.backend.catalog.domain.DomainInvariantException;
import java.time.Instant;
import java.util.Objects;
import java.util.UUID;

/**
 * Refundable AttendanceDeposit aggregate backing VisitRequest confirmation (INV-04).
 * Pure domain model with zero Spring, JPA, or Stripe SDK dependencies.
 */
public final class AttendanceDeposit {

    public static final String DEFAULT_CURRENCY = "USD";

    private final UUID escrowAccountId;
    private final UUID visitId;
    private final UUID propertyId;
    private final String ownerId;
    private final String tenantId;
    private final long amountCents;
    private final String currency;
    private AttendanceDepositStatus status;
    private String checkoutSessionId;
    private String paymentIntentId;
    private String refundId;
    private final String idempotencyKey;
    private Instant heldAt;
    private Instant settledAt;
    private final Instant createdAt;
    private Instant updatedAt;

    private AttendanceDeposit(
            UUID escrowAccountId,
            UUID visitId,
            UUID propertyId,
            String ownerId,
            String tenantId,
            long amountCents,
            String currency,
            AttendanceDepositStatus status,
            String checkoutSessionId,
            String paymentIntentId,
            String refundId,
            String idempotencyKey,
            Instant heldAt,
            Instant settledAt,
            Instant createdAt,
            Instant updatedAt
    ) {
        this.escrowAccountId = Objects.requireNonNull(escrowAccountId, "escrowAccountId is required");
        this.visitId = Objects.requireNonNull(visitId, "visitId is required");
        this.propertyId = Objects.requireNonNull(propertyId, "propertyId is required");
        this.ownerId = ownerId;
        this.tenantId = Objects.requireNonNull(tenantId, "tenantId is required");
        if (amountCents <= 0) {
            throw new DomainInvariantException("INVALID_DEPOSIT_AMOUNT", "Deposit amount must be positive");
        }
        this.amountCents = amountCents;
        this.currency = (currency == null || currency.isBlank()) ? DEFAULT_CURRENCY : currency.toUpperCase();
        this.status = Objects.requireNonNull(status, "status is required");
        this.checkoutSessionId = checkoutSessionId;
        this.paymentIntentId = paymentIntentId;
        this.refundId = refundId;
        this.idempotencyKey = Objects.requireNonNull(idempotencyKey, "idempotencyKey is required");
        this.heldAt = heldAt;
        this.settledAt = settledAt;
        Instant now = Instant.now();
        this.createdAt = createdAt == null ? now : createdAt;
        this.updatedAt = updatedAt == null ? this.createdAt : updatedAt;
    }

    public static AttendanceDeposit createPending(
            UUID visitId,
            UUID propertyId,
            String ownerId,
            String tenantId,
            long amountCents,
            String currency,
            String checkoutSessionId,
            Instant now
    ) {
        Instant ts = now == null ? Instant.now() : now;
        return new AttendanceDeposit(
                UUID.randomUUID(),
                visitId,
                propertyId,
                ownerId,
                tenantId,
                amountCents,
                currency,
                AttendanceDepositStatus.PENDING,
                checkoutSessionId,
                null,
                null,
                refundIdempotencyKey(visitId),
                null,
                null,
                ts,
                ts
        );
    }

    public static AttendanceDeposit rehydrate(
            UUID escrowAccountId,
            UUID visitId,
            UUID propertyId,
            String ownerId,
            String tenantId,
            long amountCents,
            String currency,
            AttendanceDepositStatus status,
            String checkoutSessionId,
            String paymentIntentId,
            String refundId,
            String idempotencyKey,
            Instant heldAt,
            Instant settledAt,
            Instant createdAt,
            Instant updatedAt
    ) {
        return new AttendanceDeposit(
                escrowAccountId,
                visitId,
                propertyId,
                ownerId,
                tenantId,
                amountCents,
                currency,
                status,
                checkoutSessionId,
                paymentIntentId,
                refundId,
                idempotencyKey,
                heldAt,
                settledAt,
                createdAt,
                updatedAt
        );
    }

    public static String refundIdempotencyKey(UUID visitId) {
        Objects.requireNonNull(visitId, "visitId is required");
        return "visit-" + visitId + "-refund";
    }

    public static String checkoutIdempotencyKey(UUID visitId) {
        Objects.requireNonNull(visitId, "visitId is required");
        return "visit-" + visitId + "-checkout";
    }

    public void updatePendingCheckoutSession(String newCheckoutSessionId, Instant now) {
        if (this.status != AttendanceDepositStatus.PENDING) {
            throw new DomainInvariantException(
                    "DEPOSIT_ALREADY_SETTLED",
                    "Cannot replace checkout session when deposit status is " + this.status
            );
        }
        if (newCheckoutSessionId == null || newCheckoutSessionId.isBlank()) {
            throw new DomainInvariantException("CHECKOUT_SESSION_REQUIRED", "checkoutSessionId is required");
        }
        this.checkoutSessionId = newCheckoutSessionId;
        this.updatedAt = now == null ? Instant.now() : now;
    }

    /**
     * Marks the deposit as held once payment is confirmed by a signed webhook.
     * Idempotent if the deposit is already HELD or REFUNDED_100.
     */
    public boolean markHeld(String paymentIntentId, Instant now) {
        if (this.status == AttendanceDepositStatus.HELD || this.status == AttendanceDepositStatus.REFUNDED_100) {
            return false;
        }
        if (paymentIntentId == null || paymentIntentId.isBlank()) {
            throw new DomainInvariantException("PAYMENT_INTENT_REQUIRED", "paymentIntentId is required to hold deposit");
        }
        Instant ts = now == null ? Instant.now() : now;
        this.paymentIntentId = paymentIntentId;
        this.status = AttendanceDepositStatus.HELD;
        this.heldAt = ts;
        this.updatedAt = ts;
        return true;
    }

    /**
     * Marks the deposit as 100% refunded. Idempotent if already REFUNDED_100.
     */
    public boolean markRefunded100(String refundId, Instant now) {
        if (this.status == AttendanceDepositStatus.REFUNDED_100) {
            return false;
        }
        if (this.status != AttendanceDepositStatus.HELD) {
            throw new DomainInvariantException(
                    "DEPOSIT_NOT_REFUNDABLE",
                    "Cannot refund deposit in status " + this.status + " for visit " + visitId
            );
        }
        Instant ts = now == null ? Instant.now() : now;
        this.refundId = refundId;
        this.status = AttendanceDepositStatus.REFUNDED_100;
        this.settledAt = ts;
        this.updatedAt = ts;
        return true;
    }

    public boolean isPaidOrRefunded() {
        return status == AttendanceDepositStatus.HELD || status == AttendanceDepositStatus.REFUNDED_100;
    }

    public UUID escrowAccountId() {
        return escrowAccountId;
    }

    public UUID visitId() {
        return visitId;
    }

    public UUID propertyId() {
        return propertyId;
    }

    public String ownerId() {
        return ownerId;
    }

    public String tenantId() {
        return tenantId;
    }

    public long amountCents() {
        return amountCents;
    }

    public String currency() {
        return currency;
    }

    public AttendanceDepositStatus status() {
        return status;
    }

    public String checkoutSessionId() {
        return checkoutSessionId;
    }

    public String paymentIntentId() {
        return paymentIntentId;
    }

    public String refundId() {
        return refundId;
    }

    public String idempotencyKey() {
        return idempotencyKey;
    }

    public Instant heldAt() {
        return heldAt;
    }

    public Instant settledAt() {
        return settledAt;
    }

    public Instant createdAt() {
        return createdAt;
    }

    public Instant updatedAt() {
        return updatedAt;
    }
}
