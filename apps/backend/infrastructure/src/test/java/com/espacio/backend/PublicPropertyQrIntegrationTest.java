package com.espacio.backend;

import static org.hamcrest.Matchers.is;
import static org.hamcrest.Matchers.notNullValue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.espacio.backend.catalog.application.port.out.PropertyRepositoryPort;
import com.espacio.backend.catalog.domain.AccessSpecification;
import com.espacio.backend.catalog.domain.Property;
import com.espacio.backend.catalog.domain.PropertyStatus;
import com.espacio.backend.catalog.domain.RoomDimension;
import com.espacio.backend.shared.domain.AuditMetadata;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;

@SpringBootTest(properties = "management.health.redis.enabled=false")
@AutoConfigureMockMvc
class PublicPropertyQrIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private PropertyRepositoryPort propertyRepositoryPort;

    @Test
    void getPublicProperty_returns200WithoutJwt_forAvailableProperty() throws Exception {
        UUID propertyId = UUID.randomUUID();
        propertyRepositoryPort.save(new Property(
                propertyId,
                "landlord-secret",
                "Local QR Publico",
                "Quito Norte",
                "COMMERCIAL_RETAIL",
                180000L,
                List.of(new RoomDimension("Sala", 5.0, 4.0, 3.0)),
                new AccessSpecification(1.2, 2.1, 0, true),
                PropertyStatus.AVAILABLE,
                AuditMetadata.create("landlord-secret")
        ));

        String code = Property.derivePublicCode(propertyId);

        mockMvc.perform(get("/api/v1/public/properties/{code}", code))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.code", is(code)))
                .andExpect(jsonPath("$.propertyId", is(propertyId.toString())))
                .andExpect(jsonPath("$.title", is("Local QR Publico")))
                .andExpect(jsonPath("$.zone", is("Quito Norte")))
                .andExpect(jsonPath("$.propertyKind", is("COMMERCIAL_RETAIL")))
                .andExpect(jsonPath("$.monthlyRentCents", is(180000)))
                .andExpect(jsonPath("$.status", is("AVAILABLE")))
                .andExpect(jsonPath("$.rooms[0].name", is("Sala")))
                .andExpect(jsonPath("$.accessSpecification.mainDoorWidth", is(1.2)))
                .andExpect(jsonPath("$.landlordId").doesNotExist())
                .andExpect(jsonPath("$.audit").doesNotExist())
                .andExpect(jsonPath("$.createdBy").doesNotExist())
                .andExpect(jsonPath("$.updatedBy").doesNotExist())
                .andExpect(jsonPath("$.deletedAt").doesNotExist());
    }

    @Test
    void getPublicProperty_returns404_whenDraftOrUnknown() throws Exception {
        UUID draftId = UUID.randomUUID();
        propertyRepositoryPort.save(new Property(
                draftId,
                "landlord-secret",
                "Draft No Publicado",
                "Quito Sur",
                "COMMERCIAL_RETAIL",
                100000L,
                List.of(new RoomDimension("Sala", 5.0, 4.0, 3.0)),
                new AccessSpecification(1.0, 2.0, 0, true),
                PropertyStatus.DRAFT,
                AuditMetadata.create("landlord-secret")
        ));

        mockMvc.perform(get("/api/v1/public/properties/{code}", Property.derivePublicCode(draftId)))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.errorCode", is("PROPERTY_NOT_FOUND")));

        mockMvc.perform(get("/api/v1/public/properties/{code}", "ESP-NOEXIST"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.errorCode", is("PROPERTY_NOT_FOUND")));
    }

    @Test
    void getPublicProperty_returns410_whenDeleted() throws Exception {
        UUID propertyId = UUID.randomUUID();
        Property deleted = new Property(
                propertyId,
                "landlord-secret",
                "Local Eliminado",
                "Quito Centro",
                "COMMERCIAL_RETAIL",
                100000L,
                List.of(new RoomDimension("Sala", 5.0, 4.0, 3.0)),
                new AccessSpecification(1.0, 2.0, 0, true),
                PropertyStatus.AVAILABLE,
                AuditMetadata.create("landlord-secret")
        );
        deleted.softDelete("admin");
        propertyRepositoryPort.save(deleted);

        mockMvc.perform(get("/api/v1/public/properties/{code}", Property.derivePublicCode(propertyId)))
                .andExpect(status().isGone())
                .andExpect(jsonPath("$.errorCode", is("PROPERTY_DELETED")));
    }

    @Test
    void postPublicProperty_isRejectedForAnonymous() throws Exception {
        mockMvc.perform(post("/api/v1/public/properties/{code}", "ESP-12345678")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andExpect(result -> {
                    int status = result.getResponse().getStatus();
                    if (status != 401 && status != 403) {
                        throw new AssertionError("Expected 401 or 403 but got " + status);
                    }
                });
    }

    @Test
    void getPublicProperty_acceptsPropertyUuidAsCode() throws Exception {
        UUID propertyId = UUID.randomUUID();
        propertyRepositoryPort.save(new Property(
                propertyId,
                "landlord-secret",
                "Local por UUID",
                "Quito Norte",
                "COMMERCIAL_RETAIL",
                150000L,
                List.of(new RoomDimension("Sala", 5.0, 4.0, 3.0)),
                new AccessSpecification(1.2, 2.1, 0, true),
                PropertyStatus.AVAILABLE,
                AuditMetadata.create("landlord-secret")
        ));

        mockMvc.perform(get("/api/v1/public/properties/{code}", propertyId.toString()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.propertyId", is(propertyId.toString())))
                .andExpect(jsonPath("$.code", notNullValue()));
    }

    @Test
    void listPublicProperties_returns200WithoutJwt_onlyAvailableAndWithoutAudit() throws Exception {
        UUID availableId = UUID.randomUUID();
        propertyRepositoryPort.save(new Property(
                availableId,
                "landlord-secret",
                "Public Catalog Loft",
                "La Carolina, Quito",
                "COMMERCIAL_RETAIL",
                145000L,
                List.of(new RoomDimension("Main", 6.0, 5.0, 3.0)),
                new AccessSpecification(1.2, 2.2, 0, true),
                PropertyStatus.AVAILABLE,
                AuditMetadata.create("landlord-secret")
        ));

        UUID draftId = UUID.randomUUID();
        propertyRepositoryPort.save(new Property(
                draftId,
                "landlord-secret",
                "Hidden Draft Loft",
                "Quito Sur",
                "COMMERCIAL_RETAIL",
                110000L,
                List.of(new RoomDimension("Main", 5.0, 4.0, 3.0)),
                new AccessSpecification(1.0, 2.1, 0, true),
                PropertyStatus.DRAFT,
                AuditMetadata.create("landlord-secret")
        ));

        mockMvc.perform(get("/api/v1/public/properties"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[?(@.propertyId=='" + availableId + "')].title",
                        org.hamcrest.Matchers.hasItem("Public Catalog Loft")))
                .andExpect(jsonPath("$[?(@.propertyId=='" + draftId + "')]").isEmpty())
                .andExpect(jsonPath("$[0].landlordId").doesNotExist())
                .andExpect(jsonPath("$[0].audit").doesNotExist());
    }
}
