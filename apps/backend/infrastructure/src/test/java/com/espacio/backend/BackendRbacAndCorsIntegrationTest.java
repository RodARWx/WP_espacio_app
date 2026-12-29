package com.espacio.backend;

import static org.hamcrest.Matchers.is;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.options;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.espacio.backend.catalog.application.port.out.PropertyRepositoryPort;
import com.espacio.backend.catalog.domain.AccessSpecification;
import com.espacio.backend.catalog.domain.Property;
import com.espacio.backend.catalog.domain.PropertyStatus;
import com.espacio.backend.catalog.domain.RoomDimension;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.test.web.servlet.MockMvc;

@SpringBootTest(properties = "management.health.redis.enabled=false")
@AutoConfigureMockMvc
class BackendRbacAndCorsIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private PropertyRepositoryPort propertyRepositoryPort;

    @Test
    void preflightOptionsReturnsCorsAllowOrigin() throws Exception {
        mockMvc.perform(options("/api/v1/properties")
                        .header(HttpHeaders.ORIGIN, "http://localhost:5173")
                        .header(HttpHeaders.ACCESS_CONTROL_REQUEST_METHOD, "POST")
                        .header(
                                HttpHeaders.ACCESS_CONTROL_REQUEST_HEADERS,
                                "Authorization,Content-Type,X-Correlation-ID,Idempotency-Key"
                        ))
                .andExpect(status().isOk())
                .andExpect(header().string(HttpHeaders.ACCESS_CONTROL_ALLOW_ORIGIN, "http://localhost:5173"));
    }

    @Test
    void publicEndpointIsAccessibleWithoutJwt() throws Exception {
        mockMvc.perform(get("/api/v1/public/ping"))
                .andExpect(status().isNotFound()); // no controller, but security allows (not 401/403)
    }

    @Test
    void createProperty_enforcesRbacAndAllowsLandlord() throws Exception {
        String payload = """
                {
                  "title":"RBAC Loft",
                  "zone":"Quito Norte",
                  "propertyKind":"COMMERCIAL_RETAIL",
                  "monthlyRentCents":150000
                }
                """;

        mockMvc.perform(post("/api/v1/properties")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(payload))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(post("/api/v1/properties")
                        .with(jwt().authorities(new SimpleGrantedAuthority("ROLE_TENANT")))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(payload))
                .andExpect(status().isForbidden());

        mockMvc.perform(post("/api/v1/properties")
                        .with(jwt().authorities(new SimpleGrantedAuthority("ROLE_LANDLORD")))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(payload))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.title", is("RBAC Loft")));
    }

    @Test
    void createProperty_acceptsOwnerAliasForBackwardCompatibility() throws Exception {
        String payload = """
                {
                  "title":"Alias Loft",
                  "zone":"Quito Sur",
                  "propertyKind":"COMMERCIAL_RETAIL",
                  "monthlyRentCents":120000
                }
                """;

        // Compat: legacy ROLE_OWNER is accepted (normalized to LANDLORD in converter for real JWT claims).
        mockMvc.perform(post("/api/v1/properties")
                        .with(jwt().authorities(new SimpleGrantedAuthority("ROLE_OWNER")))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(payload))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.title", is("Alias Loft")));
    }

    @Test
    void createTimeSlot_blocksTenantAndAllowsLandlord() throws Exception {
        UUID propertyId = seedProperty();

        mockMvc.perform(post("/api/v1/properties/{propertyId}/time-slots", propertyId)
                        .with(jwt().authorities(new SimpleGrantedAuthority("ROLE_TENANT")))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"date\":\"2027-02-01\",\"slot\":\"1000-1030\"}"))
                .andExpect(status().isForbidden());

        mockMvc.perform(post("/api/v1/properties/{propertyId}/time-slots", propertyId)
                        .with(jwt().authorities(new SimpleGrantedAuthority("ROLE_LANDLORD")))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"date\":\"2027-02-01\",\"slot\":\"1000-1030\"}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.propertyId", is(propertyId.toString())));
    }

    @Test
    void jwtSubjectUuidPropagatesToLandlordAndTenantIdentity() throws Exception {
        UUID landlordId = UUID.randomUUID();
        UUID tenantId = UUID.randomUUID();
        UUID propertyId = seedProperty();

        String createPropertyPayload = """
                {
                  "title":"JWT Identity Loft",
                  "zone":"Quito Centro",
                  "propertyKind":"COMMERCIAL_RETAIL",
                  "monthlyRentCents":180000
                }
                """;

        mockMvc.perform(post("/api/v1/properties")
                        .with(jwt().jwt(j -> j.subject(landlordId.toString()))
                                .authorities(new SimpleGrantedAuthority("ROLE_LANDLORD")))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(createPropertyPayload))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.landlordId", is(landlordId.toString())))
                .andExpect(jsonPath("$.audit.userId", is(landlordId.toString())));

        // Verify tenant identity is taken from JWT sub (not headers/body).
        String scheduleVisitPayload = """
                {
                  "propertyId":"%s",
                  "visitorName":"Tenant User",
                  "slotStartAt":"2027-03-01T14:00:00Z",
                  "slotEndAt":"2027-03-01T14:30:00Z",
                  "notes":"jwt-sub-propagation"
                }
                """.formatted(propertyId);

        mockMvc.perform(post("/api/v1/visits")
                        .with(jwt().jwt(j -> j.subject(tenantId.toString()))
                                .authorities(new SimpleGrantedAuthority("ROLE_TENANT")))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(scheduleVisitPayload))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.tenantId", is(tenantId.toString())))
                .andExpect(jsonPath("$.audit.userId", is(tenantId.toString())));
    }

    private UUID seedProperty() {
        UUID propertyId = UUID.randomUUID();
        propertyRepositoryPort.save(new Property(
                propertyId,
                "seed-landlord",
                "Seed Property",
                "Quito Norte",
                "COMMERCIAL_RETAIL",
                100_000L,
                List.of(new RoomDimension("Main", 5.0, 4.0, 3.0)),
                new AccessSpecification(1.0, 2.1, 0, true),
                PropertyStatus.AVAILABLE,
                null
        ));
        return propertyId;
    }
}
