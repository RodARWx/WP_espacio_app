package com.espacio.backend;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.espacio.backend.payments.application.port.out.AttendanceDepositRepositoryPort;
import com.espacio.backend.payments.domain.AttendanceDeposit;
import com.espacio.backend.payments.domain.AttendanceDepositStatus;
import com.espacio.backend.scheduling.application.port.out.VisitRequestRepositoryPort;
import com.espacio.backend.scheduling.domain.VisitRequest;
import com.espacio.backend.scheduling.domain.VisitStatus;
import com.espacio.backend.shared.domain.AuditMetadata;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.HexFormat;
import java.util.UUID;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import org.junit.jupiter.api.Assertions;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.MockMvc;

@SpringBootTest
@AutoConfigureMockMvc
@TestPropertySource(properties = {
        "espacio.payments.stripe.webhook-secret=whsec_test_secret_gpwp182",
        "espacio.payments.stripe.deposit-amount-cents=500"
})
class StripeWebhookIntegrationTest {

    private static final String WEBHOOK_SECRET = "whsec_test_secret_gpwp182";

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private VisitRequestRepositoryPort visitRequestRepositoryPort;

    @Autowired
    private AttendanceDepositRepositoryPort depositRepositoryPort;

    @Test
    void rejectsMissingSignatureWithBadRequest() throws Exception {
        mockMvc.perform(post("/api/v1/webhooks/stripe")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value("MISSING_STRIPE_SIGNATURE"));
    }

    @Test
    void rejectsTamperedPayloadSignatureWithBadRequest() throws Exception {
        String original = "{\"id\":\"evt_1\",\"type\":\"checkout.session.completed\"}";
        String sig = signHeader(original, WEBHOOK_SECRET);
        String tampered = "{\"id\":\"evt_1\",\"type\":\"checkout.session.completed\" }";

        mockMvc.perform(post("/api/v1/webhooks/stripe")
                        .header("Stripe-Signature", sig)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(tampered))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value("INVALID_STRIPE_SIGNATURE"));
    }

    @Test
    void acceptsSignedCheckoutCompletedAndHandlesDuplicateIdempotently() throws Exception {
        UUID visitId = UUID.randomUUID();
        UUID propertyId = UUID.randomUUID();
        String sessionId = "cs_test_" + visitId;
        String paymentIntentId = "pi_test_" + visitId;

        VisitRequest visit = new VisitRequest(
                visitId,
                propertyId,
                UUID.randomUUID().toString(),
                "Stripe Webhook Tester",
                Instant.parse("2027-01-12T10:00:00Z"),
                Instant.parse("2027-01-12T10:30:00Z"),
                "test",
                VisitStatus.PENDING_PAYMENT,
                AuditMetadata.create("tenant-test")
        );
        visitRequestRepositoryPort.save(visit);

        AttendanceDeposit deposit = AttendanceDeposit.createPending(
                visitId, propertyId, null, visit.tenantId(), 500L, "USD", sessionId, Instant.now()
        );
        depositRepositoryPort.save(deposit);

        String payload = """
                {
                  "id": "evt_test_%s",
                  "object": "event",
                  "type": "checkout.session.completed",
                  "data": {
                    "object": {
                      "id": "%s",
                      "object": "checkout.session",
                      "client_reference_id": "%s",
                      "payment_intent": "%s"
                    }
                  }
                }
                """.formatted(visitId, sessionId, visitId, paymentIntentId);
        String sig = signHeader(payload, WEBHOOK_SECRET);

        mockMvc.perform(post("/api/v1/webhooks/stripe")
                        .header("Stripe-Signature", sig)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(payload))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.received").value(true))
                .andExpect(jsonPath("$.outcome").value("CONFIRMED"));

        Assertions.assertEquals(VisitStatus.CONFIRMED, visitRequestRepositoryPort.findById(visitId).orElseThrow().status());
        Assertions.assertEquals(AttendanceDepositStatus.HELD, depositRepositoryPort.findByVisitId(visitId).orElseThrow().status());

        // Second delivery of the exact same webhook must return 200 OK (idempotent no-op)
        mockMvc.perform(post("/api/v1/webhooks/stripe")
                        .header("Stripe-Signature", sig)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(payload))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.received").value(true))
                .andExpect(jsonPath("$.outcome").value("DUPLICATE_IGNORED"));
    }

    private static String signHeader(String payload, String secret) throws Exception {
        long timestamp = Instant.now().getEpochSecond();
        String signedPayload = timestamp + "." + payload;
        Mac mac = Mac.getInstance("HmacSHA256");
        mac.init(new SecretKeySpec(secret.getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
        String signature = HexFormat.of().formatHex(mac.doFinal(signedPayload.getBytes(StandardCharsets.UTF_8)));
        return "t=" + timestamp + ",v1=" + signature;
    }
}
