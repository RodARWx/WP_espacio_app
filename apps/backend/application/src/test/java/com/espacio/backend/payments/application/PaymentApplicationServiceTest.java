package com.espacio.backend.payments.application;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.espacio.backend.catalog.domain.DomainInvariantException;
import com.espacio.backend.payments.application.port.in.CreateDepositCheckoutUseCase;
import com.espacio.backend.payments.application.port.in.HandlePaymentWebhookUseCase;
import com.espacio.backend.payments.application.port.in.RefundDepositUseCase;
import com.espacio.backend.payments.application.port.out.AttendanceDepositRepositoryPort;
import com.espacio.backend.payments.application.port.out.PaymentGatewayPort;
import com.espacio.backend.payments.application.service.PaymentApplicationService;
import com.espacio.backend.payments.domain.AttendanceDeposit;
import com.espacio.backend.payments.domain.AttendanceDepositStatus;
import com.espacio.backend.scheduling.application.port.out.VisitRequestRepositoryPort;
import com.espacio.backend.scheduling.domain.VisitRequest;
import com.espacio.backend.scheduling.domain.VisitStatus;
import com.espacio.backend.shared.application.port.out.DomainAuditLogPort;
import com.espacio.backend.shared.domain.AuditMetadata;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicInteger;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

class PaymentApplicationServiceTest {

    private static final long FIXED_DEPOSIT_CENTS = 500L; // $5.00 USD

    private InMemoryDepositRepo depositRepo;
    private InMemoryVisitRepo visitRepo;
    private StubPaymentGateway gateway;
    private PaymentApplicationService service;

    @BeforeEach
    void setUp() {
        depositRepo = new InMemoryDepositRepo();
        visitRepo = new InMemoryVisitRepo();
        gateway = new StubPaymentGateway();
        service = new PaymentApplicationService(
                depositRepo,
                visitRepo,
                gateway,
                new NoOpAuditLog(),
                FIXED_DEPOSIT_CENTS,
                "USD"
        );
    }

    @Test
    void createsCheckoutSessionWithFixedFiveDollarDeposit() {
        VisitRequest visit = saveVisit(VisitStatus.PENDING_PAYMENT);

        CreateDepositCheckoutUseCase.CreateCheckoutResult result = service.createCheckout(
                new CreateDepositCheckoutUseCase.CreateCheckoutRequest(visit.visitId(), "tenant-1", null, null)
        );

        assertEquals(500L, result.amountCents());
        assertEquals("USD", result.currency());
        assertEquals("PENDING", result.status());
        assertTrue(result.checkoutUrl().startsWith("https://checkout.stripe.com/"));
        assertEquals(500L, gateway.lastCheckoutCommand.amountCents());
        assertEquals(AttendanceDeposit.checkoutIdempotencyKey(visit.visitId()), gateway.lastCheckoutCommand.idempotencyKey());
    }

    @Test
    void rejectsCheckoutWhenVisitIsNotPendingPayment() {
        VisitRequest visit = saveVisit(VisitStatus.CONFIRMED);

        assertThrows(DomainInvariantException.class, () -> service.createCheckout(
                new CreateDepositCheckoutUseCase.CreateCheckoutRequest(visit.visitId(), "tenant-1", null, null)
        ));
    }

    @Test
    void webhookConfirmsVisitAndIgnoresDuplicateDelivery() {
        VisitRequest visit = saveVisit(VisitStatus.PENDING_PAYMENT);
        CreateDepositCheckoutUseCase.CreateCheckoutResult checkout = service.createCheckout(
                new CreateDepositCheckoutUseCase.CreateCheckoutRequest(visit.visitId(), "tenant-1", null, null)
        );

        HandlePaymentWebhookUseCase.WebhookOutcome first = service.handleCheckoutCompleted(
                checkout.checkoutSessionId(), "pi_test_123", visit.visitId()
        );
        HandlePaymentWebhookUseCase.WebhookOutcome second = service.handleCheckoutCompleted(
                checkout.checkoutSessionId(), "pi_test_123", visit.visitId()
        );

        assertEquals(HandlePaymentWebhookUseCase.WebhookOutcome.CONFIRMED, first);
        assertEquals(HandlePaymentWebhookUseCase.WebhookOutcome.DUPLICATE_IGNORED, second);
        assertEquals(VisitStatus.CONFIRMED, visitRepo.findById(visit.visitId()).orElseThrow().status());
        assertEquals(AttendanceDepositStatus.HELD, depositRepo.findByVisitId(visit.visitId()).orElseThrow().status());
        assertEquals("pi_test_123", depositRepo.findByVisitId(visit.visitId()).orElseThrow().paymentIntentId());
    }

    @Test
    void lateWebhookOnExpiredVisitTriggersAutomaticRefundWithoutResurrecting() {
        VisitRequest visit = saveVisit(VisitStatus.PENDING_PAYMENT);
        CreateDepositCheckoutUseCase.CreateCheckoutResult checkout = service.createCheckout(
                new CreateDepositCheckoutUseCase.CreateCheckoutRequest(visit.visitId(), "tenant-1", null, null)
        );

        visit.updateScheduleOrStatus(null, null, VisitStatus.EXPIRED, "system");
        visitRepo.save(visit);

        HandlePaymentWebhookUseCase.WebhookOutcome outcome = service.handleCheckoutCompleted(
                checkout.checkoutSessionId(), "pi_late_999", visit.visitId()
        );

        assertEquals(HandlePaymentWebhookUseCase.WebhookOutcome.REFUNDED_LATE_PAYMENT, outcome);
        assertEquals(VisitStatus.EXPIRED, visitRepo.findById(visit.visitId()).orElseThrow().status());
        assertEquals(AttendanceDepositStatus.REFUNDED_100, depositRepo.findByVisitId(visit.visitId()).orElseThrow().status());
        assertEquals(1, gateway.refundCalls.get());
        assertEquals(AttendanceDeposit.refundIdempotencyKey(visit.visitId()), gateway.lastRefundCommand.idempotencyKey());
    }

    @Test
    void refundOnCheckInIsIdempotentAndTransitionsVisit() {
        VisitRequest visit = saveVisit(VisitStatus.PENDING_PAYMENT);
        CreateDepositCheckoutUseCase.CreateCheckoutResult checkout = service.createCheckout(
                new CreateDepositCheckoutUseCase.CreateCheckoutRequest(visit.visitId(), "tenant-1", null, null)
        );
        service.handleCheckoutCompleted(checkout.checkoutSessionId(), "pi_refund_1", visit.visitId());

        AttendanceDeposit first = service.refundDeposit(
                new RefundDepositUseCase.RefundDepositCommand(visit.visitId(), "landlord-1", "CHECK_IN")
        );
        AttendanceDeposit second = service.refundDeposit(
                new RefundDepositUseCase.RefundDepositCommand(visit.visitId(), "landlord-1", "CHECK_IN")
        );

        assertEquals(AttendanceDepositStatus.REFUNDED_100, first.status());
        assertEquals(AttendanceDepositStatus.REFUNDED_100, second.status());
        assertEquals(VisitStatus.CHECKED_IN, visitRepo.findById(visit.visitId()).orElseThrow().status());
        assertEquals(1, gateway.refundCalls.get());
        assertEquals("re_test_1", first.refundId());
    }

    private VisitRequest saveVisit(VisitStatus status) {
        UUID visitId = UUID.randomUUID();
        UUID propertyId = UUID.randomUUID();
        Instant start = Instant.parse("2027-01-10T15:00:00Z");
        Instant end = Instant.parse("2027-01-10T15:30:00Z");
        VisitRequest visit = new VisitRequest(
                visitId,
                propertyId,
                UUID.randomUUID().toString(),
                "Test Tenant",
                start,
                end,
                "Stripe test",
                status,
                AuditMetadata.create("tenant-1")
        );
        return visitRepo.save(visit);
    }

    private static final class StubPaymentGateway implements PaymentGatewayPort {
        private final AtomicInteger refundCalls = new AtomicInteger();
        private CreateCheckoutCommand lastCheckoutCommand;
        private RefundCommand lastRefundCommand;

        @Override
        public CheckoutSessionResult createCheckoutSession(CreateCheckoutCommand command) {
            this.lastCheckoutCommand = command;
            return new CheckoutSessionResult("cs_test_" + command.visitId(), "https://checkout.stripe.com/c/pay/cs_test_" + command.visitId());
        }

        @Override
        public RefundResult refundPayment(RefundCommand command) {
            this.lastRefundCommand = command;
            int n = refundCalls.incrementAndGet();
            return new RefundResult("re_test_" + n, "succeeded");
        }
    }

    private static final class InMemoryDepositRepo implements AttendanceDepositRepositoryPort {
        private final Map<UUID, AttendanceDeposit> store = new ConcurrentHashMap<>();

        @Override
        public AttendanceDeposit save(AttendanceDeposit deposit) {
            store.put(deposit.visitId(), deposit);
            return deposit;
        }

        @Override
        public Optional<AttendanceDeposit> findByVisitId(UUID visitId) {
            return Optional.ofNullable(store.get(visitId));
        }

        @Override
        public Optional<AttendanceDeposit> findByCheckoutSessionId(String checkoutSessionId) {
            return store.values().stream()
                    .filter(d -> checkoutSessionId.equals(d.checkoutSessionId()))
                    .findFirst();
        }

        @Override
        public Optional<AttendanceDeposit> findByPaymentIntentId(String paymentIntentId) {
            return store.values().stream()
                    .filter(d -> paymentIntentId.equals(d.paymentIntentId()))
                    .findFirst();
        }
    }

    private static final class InMemoryVisitRepo implements VisitRequestRepositoryPort {
        private final Map<UUID, VisitRequest> store = new ConcurrentHashMap<>();

        @Override
        public Optional<VisitRequest> findById(UUID visitId) {
            return Optional.ofNullable(store.get(visitId));
        }

        @Override
        public List<VisitRequest> findAllActive() {
            return new ArrayList<>(store.values());
        }

        @Override
        public List<VisitRequest> findByPropertyIdActive(UUID propertyId) {
            return store.values().stream().filter(v -> v.propertyId().equals(propertyId)).toList();
        }

        @Override
        public VisitRequest save(VisitRequest visitRequest) {
            store.put(visitRequest.visitId(), visitRequest);
            return visitRequest;
        }
    }

    private static final class NoOpAuditLog implements DomainAuditLogPort {
        @Override
        public AuditEntry append(String aggregateType, String aggregateId, String eventType, String actorId, Map<String, Object> metadata) {
            return new AuditEntry(UUID.randomUUID().toString(), aggregateType, aggregateId, eventType, actorId, Instant.now(), metadata, AuditMetadata.create(actorId));
        }

        @Override
        public List<AuditEntry> findActiveByAggregate(String aggregateType, String aggregateId) {
            return List.of();
        }

        @Override
        public void softDeleteByAggregate(String aggregateType, String aggregateId, String actorId) {
        }
    }
}
