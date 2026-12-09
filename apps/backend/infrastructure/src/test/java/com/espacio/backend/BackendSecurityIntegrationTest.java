package com.espacio.backend;

import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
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
import org.springframework.http.MediaType;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.test.web.servlet.MockMvc;

@SpringBootTest(properties = "management.health.redis.enabled=false")
@AutoConfigureMockMvc
class BackendSecurityIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private PropertyRepositoryPort propertyRepositoryPort;

    @Test
    void actuatorAndSwaggerArePublicInDefaultQaProfile() throws Exception {
        mockMvc.perform(get("/actuator/health"))
                .andExpect(status().isOk());

        mockMvc.perform(get("/v3/api-docs"))
                .andExpect(status().isOk());
    }

    @Test
    void protectedEndpointRejectsAnonymousWith401() throws Exception {
        UUID propertyId = UUID.randomUUID();
        mockMvc.perform(post("/api/v1/properties/{id}/publish", propertyId))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(post("/api/v1/properties/{id}/space-fit", propertyId)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"items\":[{\"name\":\"Desk\",\"length\":1.2,\"width\":0.8,\"height\":0.75,\"quantity\":1}]}"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void visitorRoleReceives403OnOwnerPublishEndpoint() throws Exception {
        UUID propertyId = UUID.randomUUID();
        mockMvc.perform(post("/api/v1/properties/{id}/publish", propertyId)
                        .with(jwt().authorities(new SimpleGrantedAuthority("ROLE_VISITOR"))))
                .andExpect(status().isForbidden());
    }

    @Test
    void ownerJwtCanPublishProperty() throws Exception {
        UUID propertyId = UUID.randomUUID();
        Property draft = new Property(
                propertyId,
                "owner-1",
                "Security Test Space",
                List.of(new RoomDimension("Studio", 6.0, 4.0, 3.0)),
                new AccessSpecification(1.0, 2.1, 0, true),
                PropertyStatus.DRAFT
        );
        propertyRepositoryPort.save(draft);

        mockMvc.perform(post("/api/v1/properties/{id}/publish", propertyId)
                        .with(jwt().authorities(new SimpleGrantedAuthority("ROLE_OWNER"))))
                .andExpect(status().isOk());
    }
}
