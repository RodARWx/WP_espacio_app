package com.espacio.backend.payments.infrastructure.adapter.out;

import com.espacio.backend.payments.application.port.out.AttendanceDepositRepositoryPort;
import com.espacio.backend.payments.domain.AttendanceDeposit;
import com.espacio.backend.payments.domain.AttendanceDepositStatus;
import com.espacio.backend.payments.infrastructure.persistence.AttendanceDepositJpaEntity;
import com.espacio.backend.payments.infrastructure.persistence.SpringDataAttendanceDepositJpaRepository;
import java.util.Optional;
import java.util.UUID;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Primary;
import org.springframework.stereotype.Repository;

/**
 * MySQL/JPA outbound adapter for AttendanceDepositRepositoryPort (escrow_accounts table).
 */
@Repository
@Primary
@ConditionalOnProperty(name = "spring.datasource.url")
public class MySqlAttendanceDepositRepositoryAdapter implements AttendanceDepositRepositoryPort {

    private final SpringDataAttendanceDepositJpaRepository jpaRepository;

    public MySqlAttendanceDepositRepositoryAdapter(SpringDataAttendanceDepositJpaRepository jpaRepository) {
        this.jpaRepository = jpaRepository;
    }

    @Override
    public AttendanceDeposit save(AttendanceDeposit deposit) {
        AttendanceDepositJpaEntity saved = jpaRepository.save(toEntity(deposit));
        return toDomain(saved);
    }

    @Override
    public Optional<AttendanceDeposit> findByVisitId(UUID visitId) {
        return jpaRepository.findByBookingId(visitId.toString()).map(this::toDomain);
    }

    @Override
    public Optional<AttendanceDeposit> findByCheckoutSessionId(String checkoutSessionId) {
        return jpaRepository.findByStripeCheckoutSessionId(checkoutSessionId).map(this::toDomain);
    }

    @Override
    public Optional<AttendanceDeposit> findByPaymentIntentId(String paymentIntentId) {
        return jpaRepository.findByStripePaymentIntentId(paymentIntentId).map(this::toDomain);
    }

    private AttendanceDepositJpaEntity toEntity(AttendanceDeposit deposit) {
        AttendanceDepositJpaEntity entity = new AttendanceDepositJpaEntity();
        entity.setEscrowAccountId(deposit.escrowAccountId().toString());
        entity.setBookingId(deposit.visitId().toString());
        entity.setSpaceId(deposit.propertyId().toString());
        entity.setOwnerId(deposit.ownerId());
        entity.setTenantId(deposit.tenantId());
        entity.setUserId(deposit.tenantId());
        entity.setDepositAmountCents(deposit.amountCents());
        entity.setCurrency(deposit.currency());
        entity.setEscrowStatus(deposit.status().name());
        entity.setStatus("ACTIVE");
        entity.setStripeCheckoutSessionId(deposit.checkoutSessionId());
        entity.setStripePaymentIntentId(deposit.paymentIntentId());
        entity.setStripeRefundId(deposit.refundId());
        entity.setIdempotencyKey(deposit.idempotencyKey());
        entity.setHeldAt(deposit.heldAt());
        entity.setSettledAt(deposit.settledAt());
        entity.setCreatedAt(deposit.createdAt());
        entity.setUpdatedAt(deposit.updatedAt());
        entity.setUpdatedBy(deposit.tenantId());
        return entity;
    }

    private AttendanceDeposit toDomain(AttendanceDepositJpaEntity entity) {
        return AttendanceDeposit.rehydrate(
                UUID.fromString(entity.getEscrowAccountId()),
                UUID.fromString(entity.getBookingId()),
                UUID.fromString(entity.getSpaceId()),
                entity.getOwnerId(),
                entity.getTenantId(),
                entity.getDepositAmountCents(),
                entity.getCurrency(),
                AttendanceDepositStatus.valueOf(entity.getEscrowStatus()),
                entity.getStripeCheckoutSessionId(),
                entity.getStripePaymentIntentId(),
                entity.getStripeRefundId(),
                entity.getIdempotencyKey(),
                entity.getHeldAt(),
                entity.getSettledAt(),
                entity.getCreatedAt(),
                entity.getUpdatedAt()
        );
    }
}
