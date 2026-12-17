package com.espacio.backend.catalog.infrastructure.persistence;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.sql.Types;
import java.time.Instant;
import org.hibernate.annotations.JdbcTypeCode;

/**
 * JPA entity mapped to the MySQL `properties` table (V1 + V2 + V3).
 */
@Entity
@Table(name = "properties")
public class PropertyJpaEntity {

    @Id
    @JdbcTypeCode(Types.CHAR)
    @Column(name = "space_id", length = 36, nullable = false, columnDefinition = "CHAR(36)")
    private String spaceId;

    @JdbcTypeCode(Types.CHAR)
    @Column(name = "owner_id", length = 36, nullable = false, columnDefinition = "CHAR(36)")
    private String ownerId;

    @JdbcTypeCode(Types.CHAR)
    @Column(name = "user_id", length = 36, nullable = false, columnDefinition = "CHAR(36)")
    private String userId;

    @Column(name = "title", length = 160, nullable = false)
    private String title;

    @Column(name = "zone", length = 120, nullable = false)
    private String zone;

    @JdbcTypeCode(Types.CHAR)
    @Column(name = "property_kind", length = 32, nullable = false,
            columnDefinition = "ENUM('COMMERCIAL_RETAIL','RESIDENTIAL','WAREHOUSE_STUDIO')")
    private String propertyKind;

    @Column(name = "monthly_rent_cents", nullable = false, columnDefinition = "BIGINT UNSIGNED")
    private long monthlyRentCents;

    @JdbcTypeCode(Types.CHAR)
    @Column(name = "currency", length = 3, nullable = false, columnDefinition = "CHAR(3)")
    private String currency = "USD";

    @JdbcTypeCode(Types.CHAR)
    @Column(name = "status", length = 24, nullable = false,
            columnDefinition = "ENUM('DRAFT','AVAILABLE','RENTED','ARCHIVED','DELETED')")
    private String status;

    @Column(name = "rooms_json", columnDefinition = "JSON")
    private String roomsJson;

    @Column(name = "access_spec_json", columnDefinition = "JSON")
    private String accessSpecJson;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    @JdbcTypeCode(Types.CHAR)
    @Column(name = "updated_by", length = 36, columnDefinition = "CHAR(36)")
    private String updatedBy;

    @Column(name = "deleted_at")
    private Instant deletedAt;

    public PropertyJpaEntity() {
    }

    public String getSpaceId() {
        return spaceId;
    }

    public void setSpaceId(String spaceId) {
        this.spaceId = spaceId;
    }

    public String getOwnerId() {
        return ownerId;
    }

    public void setOwnerId(String ownerId) {
        this.ownerId = ownerId;
    }

    public String getUserId() {
        return userId;
    }

    public void setUserId(String userId) {
        this.userId = userId;
    }

    public String getTitle() {
        return title;
    }

    public void setTitle(String title) {
        this.title = title;
    }

    public String getZone() {
        return zone;
    }

    public void setZone(String zone) {
        this.zone = zone;
    }

    public String getPropertyKind() {
        return propertyKind;
    }

    public void setPropertyKind(String propertyKind) {
        this.propertyKind = propertyKind;
    }

    public long getMonthlyRentCents() {
        return monthlyRentCents;
    }

    public void setMonthlyRentCents(long monthlyRentCents) {
        this.monthlyRentCents = monthlyRentCents;
    }

    public String getCurrency() {
        return currency;
    }

    public void setCurrency(String currency) {
        this.currency = currency;
    }

    public String getStatus() {
        return status;
    }

    public void setStatus(String status) {
        this.status = status;
    }

    public String getRoomsJson() {
        return roomsJson;
    }

    public void setRoomsJson(String roomsJson) {
        this.roomsJson = roomsJson;
    }

    public String getAccessSpecJson() {
        return accessSpecJson;
    }

    public void setAccessSpecJson(String accessSpecJson) {
        this.accessSpecJson = accessSpecJson;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }

    public void setCreatedAt(Instant createdAt) {
        this.createdAt = createdAt;
    }

    public Instant getUpdatedAt() {
        return updatedAt;
    }

    public void setUpdatedAt(Instant updatedAt) {
        this.updatedAt = updatedAt;
    }

    public String getUpdatedBy() {
        return updatedBy;
    }

    public void setUpdatedBy(String updatedBy) {
        this.updatedBy = updatedBy;
    }

    public Instant getDeletedAt() {
        return deletedAt;
    }

    public void setDeletedAt(Instant deletedAt) {
        this.deletedAt = deletedAt;
    }
}
