package com.espacio.backend;

import static com.tngtech.archunit.lang.syntax.ArchRuleDefinition.classes;
import static com.tngtech.archunit.lang.syntax.ArchRuleDefinition.noClasses;
import static org.junit.jupiter.api.Assertions.assertEquals;

import com.espacio.backend.catalog.application.port.in.PublishPropertyUseCase;
import com.espacio.backend.catalog.application.port.out.PropertyRepositoryPort;
import com.espacio.backend.catalog.domain.AccessSpecification;
import com.espacio.backend.catalog.domain.Property;
import com.espacio.backend.catalog.domain.PropertyStatus;
import com.espacio.backend.catalog.domain.RoomDimension;
import com.tngtech.archunit.core.domain.JavaClasses;
import com.tngtech.archunit.core.importer.ClassFileImporter;
import com.tngtech.archunit.core.importer.ImportOption;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;

@SpringBootTest
class HexagonalArchitectureTest {

    @Autowired
    private PropertyRepositoryPort propertyRepositoryPort;

    @Autowired
    private PublishPropertyUseCase publishPropertyUseCase;

    @Test
    void domainModuleContainsZeroSpringImports() {
        JavaClasses importedClasses = new ClassFileImporter()
                .withImportOption(ImportOption.Predefined.DO_NOT_INCLUDE_TESTS)
                .importPackages("com.espacio.backend");

        noClasses()
                .that().resideInAPackage("..domain..")
                .should().dependOnClassesThat().resideInAnyPackage("org.springframework..", "jakarta..")
                .check(importedClasses);
    }

    @Test
    void outboundPersistenceAdaptersImplementApplicationOutboundPorts() {
        JavaClasses importedClasses = new ClassFileImporter()
                .withImportOption(ImportOption.Predefined.DO_NOT_INCLUDE_TESTS)
                .importPackages("com.espacio.backend");

        classes()
                .that().resideInAPackage("..infrastructure.adapter.out..")
                .should().dependOnClassesThat().resideInAPackage("..application.port.out..")
                .check(importedClasses);
    }

    @Test
    void springBootContextWiresOutboundAdapterToApplicationPort() {
        UUID propertyId = UUID.randomUUID();
        Property draft = new Property(
                propertyId,
                "landlord-42",
                "Hexagonal Port Integration Check",
                List.of(new RoomDimension("Main Hall", 8.0, 5.0, 3.0)),
                new AccessSpecification(1.1, 2.2, 0, true),
                PropertyStatus.DRAFT
        );
        propertyRepositoryPort.save(draft);

        Property published = publishPropertyUseCase.publishProperty(propertyId);
        assertEquals(PropertyStatus.AVAILABLE, published.status());
    }
}
