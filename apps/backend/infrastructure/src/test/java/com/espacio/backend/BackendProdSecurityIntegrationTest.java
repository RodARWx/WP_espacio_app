package com.espacio.backend;

import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

@SpringBootTest(properties = {
    "spring.datasource.url=false",
    "spring.data.mongodb.uri=false"
})
@AutoConfigureMockMvc
@ActiveProfiles("prod")
class BackendProdSecurityIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Test
    void swaggerEndpointsAreProtectedInProdProfile() throws Exception {
        mockMvc.perform(get("/v3/api-docs"))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(get("/swagger-ui/index.html"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void visitorRoleCannotAccessSwaggerInProdProfile() throws Exception {
        mockMvc.perform(get("/v3/api-docs")
                        .with(jwt().authorities(new SimpleGrantedAuthority("ROLE_VISITOR"))))
                .andExpect(status().isForbidden());
    }

    @Test
    void adminJwtCanAccessOpenApiDocsInProdProfile() throws Exception {
        mockMvc.perform(get("/v3/api-docs")
                        .with(jwt().authorities(new SimpleGrantedAuthority("ROLE_ADMIN"))))
                .andExpect(status().isOk());
    }
}
