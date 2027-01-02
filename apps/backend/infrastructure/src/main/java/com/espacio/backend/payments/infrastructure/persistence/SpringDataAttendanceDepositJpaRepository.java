package com.espacio.backend.payments.infrastructure.persistence;

import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface SpringDataAttendanceDepositJpaRepository extends JpaRepository<AttendanceDepositJpaEntity, String> {

    Optional<AttendanceDepositJpaEntity> findByBookingId(String bookingId);

    Optional<AttendanceDepositJpaEntity> findByStripeCheckoutSessionId(String stripeCheckoutSessionId);

    Optional<AttendanceDepositJpaEntity> findByStripePaymentIntentId(String stripePaymentIntentId);
}
