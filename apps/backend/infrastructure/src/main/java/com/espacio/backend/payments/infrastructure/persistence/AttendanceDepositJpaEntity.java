package com.espacio.backend.payments.infrastructure.persistence;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.sql.Types;
import java.time.Instant;
import org.hibernate.annotations.JdbcTypeCode;

@Entity
@Table(name = "escrow_accounts")
public class AttendanceDepositJpaEntity {

    @Id
    @JdbcTypeCode(Types.CHAR)
    @Column(name = "escrow_account_id", length = 36, nullable = false, columnDefinition = "CHAR(36)")
    private String escrowAccountId;

    @JdbcTypeCode(Types.CHAR)
    @Column(name = "booking_id", length = 36, nullable = false, unique = true, columnDefinition = "CHAR(36)")
    private String bookingId;

    @JdbcTypeCode(Types.CHAR)
    @Column(name = "space_id", length = 36, nullable = false, columnDefinition = "CHAR(36)")
    private String spaceId;

    @JdbcTypeCode(Types.CHAR)
    @Column(name = "owner_id", length = 36, columnDefinition = "CHAR(36)")
    private String ownerId;

    @JdbcTypeCode(Types.CHAR)
    @Column(name = "tenant_id", length = 36, nullable = false, columnDefinition = "CHAR(36)")
    private String tenantId;

    @JdbcTypeCode(Types.CHAR)
    @Column(name = "user_id", length = 36, nullable = false, columnDefinition = "CHAR(36)")
    private String userId;

    @Column(name = "deposit_amount_cents", nullable = false)
    private long depositAmountCents;

    @JdbcTypeCode(Types.CHAR)
    @Column(name = "currency", length = 3, nullable = false, columnDefinition = "CHAR(3)")
    private String currency;

    @JdbcTypeCode(Types.CHAR)
    @Column(name = "escrow_status", length = 32, nullable = false,
            columnDefinition = "ENUM('PENDING','HELD','REFUNDED_100','RELEASED','DISPUTED','VOIDED')")
    private String escrowStatus;

    @JdbcTypeCode(Types.CHAR)
    @Column(name = "status", length = 16, nullable = false,
            columnDefinition = "ENUM('ACTIVE','DELETED')")
    private String status;

    @Column(name = "stripe_checkout_session_id", length = 128, unique = true)
    private String stripeCheckoutSessionId;

    @Column(name = "stripe_payment_intent_id", length = 128, unique = true)
    private String stripePaymentIntentId;

    @Column(name = "stripe_refund_id", length = 128)
    private String stripeRefundId;

    @Column(name = "idempotency_key", length = 128, nullable = false, unique = true)
    private String idempotencyKey;

    @Column(name = "held_at")
    private Instant heldAt;

    @Column(name = "settled_at")
    private Instant settledAt;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    @JdbcTypeCode(Types.CHAR)
    @Column(name = "updated_by", length = 36, columnDefinition = "CHAR(36)")
    private String updatedBy;

    @Column(name = "deleted_at")
    private Instant deletedAt;

    public String getEscrowAccountId() {
        return escrowAccountId;
    }

    public void setEscrowAccountId(String escrowAccountId) {
        this.escrowAccountId = escrowAccountId;
    }

    public String getBookingId() {
        return bookingId;
    }

    public void setBookingId(String bookingId) {
        this.bookingId = bookingId;
    }

    public String getSpaceId() {
        return spaceId;
    }

    public void setSpaceId(String spaceId) {
        this.spaceId = spaceId;
    }

    public String getOwnerId() {
        return ownerId;
    }

    public void setOwnerId(String ownerId) {
        this.ownerId = ownerId;
    }

    public String getTenantId() {
        return tenantId;
    }

    public void setTenantId(String tenantId) {
        this.tenantId = tenantId;
    }

    public long getDepositAmountCents() {
        return depositAmountCents;
    }

    public void setDepositAmountCents(long depositAmountCents) {
        this.depositAmountCents = depositAmountCents;
    }

    public String getCurrency() {
        return currency;
    }

    public void setCurrency(String currency) {
        this.currency = currency;
    }

    public String getEscrowStatus() {
        return escrowStatus;
    }

    public void setEscrowStatus(String escrowStatus) {
        this.escrowStatus = escrowStatus;
    }

    public String getStripeCheckoutSessionId() {
        return stripeCheckoutSessionId;
    }

    public void setStripeCheckoutSessionId(String stripeCheckoutSessionId) {
        this.stripeCheckoutSessionId = stripeCheckoutSessionId;
    }

    public String getStripePaymentIntentId() {
        return stripePaymentIntentId;
    }

    public void setStripePaymentIntentId(String stripePaymentIntentId) {
        this.stripePaymentIntentId = stripePaymentIntentId;
    }

    public String getStripeRefundId() {
        return stripeRefundId;
    }

    public void setStripeRefundId(String stripeRefundId) {
        this.stripeRefundId = stripeRefundId;
    }

    public String getIdempotencyKey() {
        return idempotencyKey;
    }

    public void setIdempotencyKey(String idempotencyKey) {
        this.idempotencyKey = idempotencyKey;
    }

    public Instant getHeldAt() {
        return heldAt;
    }

    public void setHeldAt(Instant heldAt) {
        this.heldAt = heldAt;
    }

    public Instant getSettledAt() {
        return settledAt;
    }

    public void setSettledAt(Instant settledAt) {
        this.settledAt = settledAt;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }

    public void setCreatedAt(Instant createdAt) {
        this.createdAt = createdAt;
    }

    public Instant getUpdatedAt() {
        return updatedAt;
    }

    public void setUpdatedAt(Instant updatedAt) {
        this.updatedAt = updatedAt;
    }

    public String getUserId() {
        return userId;
    }

    public void setUserId(String userId) {
        this.userId = userId;
    }

    public String getStatus() {
        return status;
    }

    public void setStatus(String status) {
        this.status = status;
    }

    public String getUpdatedBy() {
        return updatedBy;
    }

    public void setUpdatedBy(String updatedBy) {
        this.updatedBy = updatedBy;
    }

    public Instant getDeletedAt() {
        return deletedAt;
    }

    public void setDeletedAt(Instant deletedAt) {
        this.deletedAt = deletedAt;
    }
}
