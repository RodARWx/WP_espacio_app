package com.espacio.backend.payments.infrastructure.adapter.out;

import com.espacio.backend.payments.application.port.out.AttendanceDepositRepositoryPort;
import com.espacio.backend.payments.domain.AttendanceDeposit;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import org.springframework.stereotype.Repository;

/**
 * In-memory fallback adapter used in local/test Spring contexts without a MySQL datasource.
 */
@Repository
public class InMemoryAttendanceDepositRepositoryAdapter implements AttendanceDepositRepositoryPort {

    private final Map<UUID, AttendanceDeposit> byVisitId = new ConcurrentHashMap<>();

    @Override
    public AttendanceDeposit save(AttendanceDeposit deposit) {
        byVisitId.put(deposit.visitId(), deposit);
        return deposit;
    }

    @Override
    public Optional<AttendanceDeposit> findByVisitId(UUID visitId) {
        return Optional.ofNullable(byVisitId.get(visitId));
    }

    @Override
    public Optional<AttendanceDeposit> findByCheckoutSessionId(String checkoutSessionId) {
        return byVisitId.values().stream()
                .filter(d -> checkoutSessionId != null && checkoutSessionId.equals(d.checkoutSessionId()))
                .findFirst();
    }

    @Override
    public Optional<AttendanceDeposit> findByPaymentIntentId(String paymentIntentId) {
        return byVisitId.values().stream()
                .filter(d -> paymentIntentId != null && paymentIntentId.equals(d.paymentIntentId()))
                .findFirst();
    }
}
