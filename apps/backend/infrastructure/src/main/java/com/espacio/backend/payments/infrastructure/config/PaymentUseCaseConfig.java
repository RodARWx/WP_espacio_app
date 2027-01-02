package com.espacio.backend.payments.infrastructure.config;

import com.espacio.backend.payments.application.port.out.AttendanceDepositRepositoryPort;
import com.espacio.backend.payments.application.port.out.PaymentGatewayPort;
import com.espacio.backend.payments.application.service.PaymentApplicationService;
import com.espacio.backend.scheduling.application.port.out.VisitRequestRepositoryPort;
import com.espacio.backend.shared.application.port.out.DomainAuditLogPort;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
@EnableConfigurationProperties(StripeProperties.class)
public class PaymentUseCaseConfig {

    @Bean
    public PaymentApplicationService paymentApplicationService(
            AttendanceDepositRepositoryPort attendanceDepositRepositoryPort,
            VisitRequestRepositoryPort visitRequestRepositoryPort,
            PaymentGatewayPort paymentGatewayPort,
            DomainAuditLogPort domainAuditLogPort,
            StripeProperties stripeProperties
    ) {
        return new PaymentApplicationService(
                attendanceDepositRepositoryPort,
                visitRequestRepositoryPort,
                paymentGatewayPort,
                domainAuditLogPort,
                stripeProperties.depositAmountCents(),
                stripeProperties.currency()
        );
    }
}
