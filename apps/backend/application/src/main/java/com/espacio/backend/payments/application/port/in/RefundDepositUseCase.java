package com.espacio.backend.payments.application.port.in;

import com.espacio.backend.payments.domain.AttendanceDeposit;
import java.util.UUID;

public interface RefundDepositUseCase {

    AttendanceDeposit refundDeposit(RefundDepositCommand command);

    record RefundDepositCommand(
            UUID visitId,
            String actorId,
            String reason
    ) {}
}
