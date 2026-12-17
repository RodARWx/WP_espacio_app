package com.espacio.backend.catalog.infrastructure.adapter.out;

import com.espacio.backend.catalog.application.port.out.PropertyRepositoryPort;
import com.espacio.backend.catalog.domain.AccessSpecification;
import com.espacio.backend.catalog.domain.Property;
import com.espacio.backend.catalog.domain.PropertyStatus;
import com.espacio.backend.catalog.domain.RoomDimension;
import com.espacio.backend.catalog.infrastructure.persistence.PropertyJpaEntity;
import com.espacio.backend.catalog.infrastructure.persistence.SpringDataPropertyJpaRepository;
import com.espacio.backend.shared.domain.AuditMetadata;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.JavaType;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Primary;
import org.springframework.stereotype.Repository;

/**
 * MySQL/JPA outbound adapter for PropertyRepositoryPort.
 * Physical DELETE is prohibited; soft-delete persists status=DELETED and deletedAt.
 */
@Repository
@Primary
@ConditionalOnProperty(name = "spring.datasource.url")
public class MySqlPropertyRepositoryAdapter implements PropertyRepositoryPort {

    private final SpringDataPropertyJpaRepository jpaRepository;
    private final ObjectMapper objectMapper;
    private final JavaType roomListType;

    public MySqlPropertyRepositoryAdapter(
            SpringDataPropertyJpaRepository jpaRepository,
            ObjectMapper objectMapper
    ) {
        this.jpaRepository = jpaRepository;
        this.objectMapper = objectMapper;
        this.roomListType = objectMapper.getTypeFactory().constructCollectionType(List.class, RoomDimension.class);
    }

    @Override
    public Optional<Property> findById(UUID propertyId) {
        return jpaRepository
                .findBySpaceIdAndDeletedAtIsNullAndStatusNot(propertyId.toString(), PropertyStatus.DELETED.name())
                .map(this::toDomain);
    }

    @Override
    public List<Property> findAllActive() {
        return jpaRepository
                .findAllByDeletedAtIsNullAndStatusNot(PropertyStatus.DELETED.name())
                .stream()
                .map(this::toDomain)
                .toList();
    }

    @Override
    public Optional<Property> findByPublicCode(String publicCode) {
        if (publicCode == null || publicCode.isBlank()) {
            return Optional.empty();
        }
        String normalized = publicCode.trim();
        try {
            UUID asUuid = UUID.fromString(normalized);
            return jpaRepository.findById(asUuid.toString()).map(this::toDomain);
        } catch (IllegalArgumentException ignored) {
            // Not a UUID; resolve by deterministic public code.
        }
        String normalizedUpper = normalized.toUpperCase();
        return jpaRepository.findAll().stream()
                .map(this::toDomain)
                .filter(p -> p.publicCode().equalsIgnoreCase(normalizedUpper)
                        || p.propertyId().toString().equalsIgnoreCase(normalized))
                .findFirst();
    }

    @Override
    public Property save(Property property) {
        PropertyJpaEntity saved = jpaRepository.save(toEntity(property));
        return toDomain(saved);
    }

    private PropertyJpaEntity toEntity(Property property) {
        PropertyJpaEntity entity = new PropertyJpaEntity();
        entity.setSpaceId(property.propertyId().toString());
        entity.setOwnerId(property.landlordId());
        entity.setUserId(property.audit().userId());
        entity.setTitle(property.title());
        entity.setZone(property.zone());
        entity.setPropertyKind(property.propertyKind());
        entity.setMonthlyRentCents(property.monthlyRentCents());
        entity.setCurrency("USD");
        entity.setStatus(property.status().name());
        entity.setRoomsJson(serializeJson(property.rooms()));
        entity.setAccessSpecJson(
                property.accessSpecification() == null ? null : serializeJson(property.accessSpecification())
        );
        entity.setCreatedAt(property.audit().createdAt());
        entity.setUpdatedAt(property.audit().updatedAt());
        entity.setUpdatedBy(property.audit().updatedBy());
        entity.setDeletedAt(property.audit().deletedAt());
        return entity;
    }

    private Property toDomain(PropertyJpaEntity entity) {
        PropertyStatus status = PropertyStatus.valueOf(entity.getStatus());
        AuditMetadata.RecordStatus recordStatus =
                (entity.getDeletedAt() != null || status == PropertyStatus.DELETED)
                        ? AuditMetadata.RecordStatus.DELETED
                        : AuditMetadata.RecordStatus.ACTIVE;

        AuditMetadata audit = new AuditMetadata(
                entity.getUserId(),
                entity.getCreatedAt(),
                entity.getUpdatedAt(),
                entity.getUpdatedBy(),
                recordStatus,
                entity.getDeletedAt()
        );

        return new Property(
                UUID.fromString(entity.getSpaceId()),
                entity.getOwnerId(),
                entity.getTitle(),
                entity.getZone(),
                entity.getPropertyKind(),
                entity.getMonthlyRentCents(),
                deserializeRooms(entity.getRoomsJson()),
                deserializeAccessSpec(entity.getAccessSpecJson()),
                status,
                audit
        );
    }

    private String serializeJson(Object value) {
        try {
            return objectMapper.writeValueAsString(value);
        } catch (JsonProcessingException ex) {
            throw new IllegalStateException("Failed to serialize Property spatial metadata to JSON", ex);
        }
    }

    private List<RoomDimension> deserializeRooms(String json) {
        if (json == null || json.isBlank()) {
            return List.of();
        }
        try {
            return objectMapper.readValue(json, roomListType);
        } catch (JsonProcessingException ex) {
            throw new IllegalStateException("Failed to deserialize Property rooms_json", ex);
        }
    }

    private AccessSpecification deserializeAccessSpec(String json) {
        if (json == null || json.isBlank()) {
            return null;
        }
        try {
            return objectMapper.readValue(json, AccessSpecification.class);
        } catch (JsonProcessingException ex) {
            throw new IllegalStateException("Failed to deserialize Property access_spec_json", ex);
        }
    }
}
