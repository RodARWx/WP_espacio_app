package com.espacio.backend.scheduling.infrastructure.persistence;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.sql.Types;
import java.time.Instant;
import org.hibernate.annotations.JdbcTypeCode;

/**
 * JPA entity mapped to the MySQL `bookings` table (V1 + V2 + V3).
 */
@Entity
@Table(name = "bookings")
public class VisitRequestJpaEntity {

    @Id
    @JdbcTypeCode(Types.CHAR)
    @Column(name = "booking_id", length = 36, nullable = false, columnDefinition = "CHAR(36)")
    private String bookingId;

    @JdbcTypeCode(Types.CHAR)
    @Column(name = "space_id", length = 36, nullable = false, columnDefinition = "CHAR(36)")
    private String spaceId;

    @JdbcTypeCode(Types.CHAR)
    @Column(name = "owner_id", length = 36, columnDefinition = "CHAR(36)")
    private String ownerId;

    @JdbcTypeCode(Types.CHAR)
    @Column(name = "tenant_id", length = 36, nullable = false, columnDefinition = "CHAR(36)")
    private String tenantId;

    @Column(name = "visitor_name", length = 160, nullable = false)
    private String visitorName;

    @Column(name = "notes", columnDefinition = "TEXT")
    private String notes;

    @JdbcTypeCode(Types.CHAR)
    @Column(name = "user_id", length = 36, nullable = false, columnDefinition = "CHAR(36)")
    private String userId;

    @JdbcTypeCode(Types.CHAR)
    @Column(name = "time_slot_id", length = 36, columnDefinition = "CHAR(36)")
    private String timeSlotId;

    @Column(name = "slot_start_at", nullable = false)
    private Instant slotStartAt;

    @Column(name = "slot_end_at", nullable = false)
    private Instant slotEndAt;

    @JdbcTypeCode(Types.CHAR)
    @Column(name = "status", length = 32, nullable = false,
            columnDefinition = "ENUM('PENDING_PAYMENT','REQUESTED','CONFIRMED','CHECKED_IN','CANCELLED_BY_TENANT','CANCELLED_BY_LANDLORD','CANCELLED_BY_CLOSURE','LANDLORD_NO_SHOW','EXPIRED','DELETED')")
    private String status;

    @Column(name = "lock_expires_at")
    private Instant lockExpiresAt;

    @Column(name = "lock_ttl_minutes", nullable = false)
    private int lockTtlMinutes;

    @Column(name = "lock_key", length = 255)
    private String lockKey;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    @JdbcTypeCode(Types.CHAR)
    @Column(name = "updated_by", length = 36, columnDefinition = "CHAR(36)")
    private String updatedBy;

    @Column(name = "deleted_at")
    private Instant deletedAt;

    public VisitRequestJpaEntity() {
    }

    public String getBookingId() {
        return bookingId;
    }

    public void setBookingId(String bookingId) {
        this.bookingId = bookingId;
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

    public String getTenantId() {
        return tenantId;
    }

    public void setTenantId(String tenantId) {
        this.tenantId = tenantId;
    }

    public String getVisitorName() {
        return visitorName;
    }

    public void setVisitorName(String visitorName) {
        this.visitorName = visitorName;
    }

    public String getNotes() {
        return notes;
    }

    public void setNotes(String notes) {
        this.notes = notes;
    }

    public String getUserId() {
        return userId;
    }

    public void setUserId(String userId) {
        this.userId = userId;
    }

    public String getTimeSlotId() {
        return timeSlotId;
    }

    public void setTimeSlotId(String timeSlotId) {
        this.timeSlotId = timeSlotId;
    }

    public Instant getSlotStartAt() {
        return slotStartAt;
    }

    public void setSlotStartAt(Instant slotStartAt) {
        this.slotStartAt = slotStartAt;
    }

    public Instant getSlotEndAt() {
        return slotEndAt;
    }

    public void setSlotEndAt(Instant slotEndAt) {
        this.slotEndAt = slotEndAt;
    }

    public String getStatus() {
        return status;
    }

    public void setStatus(String status) {
        this.status = status;
    }

    public Instant getLockExpiresAt() {
        return lockExpiresAt;
    }

    public void setLockExpiresAt(Instant lockExpiresAt) {
        this.lockExpiresAt = lockExpiresAt;
    }

    public int getLockTtlMinutes() {
        return lockTtlMinutes;
    }

    public void setLockTtlMinutes(int lockTtlMinutes) {
        this.lockTtlMinutes = lockTtlMinutes;
    }

    public String getLockKey() {
        return lockKey;
    }

    public void setLockKey(String lockKey) {
        this.lockKey = lockKey;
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
