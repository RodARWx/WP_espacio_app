package com.espacio.backend.payments.application.port.out;

import com.espacio.backend.payments.domain.AttendanceDeposit;
import java.util.Optional;
import java.util.UUID;

public interface AttendanceDepositRepositoryPort {

    AttendanceDeposit save(AttendanceDeposit deposit);

    Optional<AttendanceDeposit> findByVisitId(UUID visitId);

    Optional<AttendanceDeposit> findByCheckoutSessionId(String checkoutSessionId);

    Optional<AttendanceDeposit> findByPaymentIntentId(String paymentIntentId);
}
