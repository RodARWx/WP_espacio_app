-- =============================================================================
-- Migration: V3__align_schema_with_domain_models.sql
-- Ticket:    GPWP-150 ([S4-DB-02] Auditar migraciones SQL existentes vs. modelo de dominio)
-- Engine:    MySQL 8.4 LTS (InnoDB, utf8mb4_0900_ai_ci)
-- Purpose:   Aligns V1/V2 schema with Java domain models (Property, TimeSlot,
--            VisitRequest) so MySQL/JPA repositories in GPWP-151 and GPWP-152
--            persist all domain fields without constraint or mapping gaps.
-- =============================================================================

-- 1. properties: add JSON columns for RoomDimension list and AccessSpecification
ALTER TABLE properties
    ADD COLUMN rooms_json JSON NULL COMMENT 'Serialized List<RoomDimension> for MySQL catalog persistence' AFTER spatial_sheet_ref,
    ADD COLUMN access_spec_json JSON NULL COMMENT 'Serialized AccessSpecification for MySQL catalog persistence' AFTER rooms_json;

-- 2. time_slots: create missing table for scheduling.domain.TimeSlot
CREATE TABLE IF NOT EXISTS time_slots (
    time_slot_id    CHAR(36)     NOT NULL COMMENT 'Primary UUID identifier for the TimeSlot',
    space_id        CHAR(36)     NOT NULL COMMENT 'FK to properties.space_id',
    slot_date       DATE         NOT NULL COMMENT 'Calendar date of the slot',
    slot_label      VARCHAR(32)  NOT NULL COMMENT 'Slot window label (without colon per domain invariant)',
    status          ENUM('AVAILABLE', 'LOCKED', 'BOOKED', 'CANCELLED') NOT NULL DEFAULT 'AVAILABLE',
    created_at      TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    updated_at      TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
    CONSTRAINT pk_time_slots PRIMARY KEY (time_slot_id),
    CONSTRAINT uq_time_slots_space_date_slot UNIQUE (space_id, slot_date, slot_label),
    CONSTRAINT fk_time_slots_space FOREIGN KEY (space_id)
        REFERENCES properties (space_id)
        ON UPDATE RESTRICT
        ON DELETE RESTRICT,
    INDEX idx_time_slots_space_date (space_id, slot_date)
) ENGINE=InnoDB
  DEFAULT CHARSET=utf8mb4
  COLLATE=utf8mb4_0900_ai_ci
  COMMENT='Schedulable property time slots (scheduling.domain.TimeSlot)';

-- 3. bookings: align nullability and missing fields with scheduling.domain.VisitRequest
ALTER TABLE bookings
    MODIFY COLUMN owner_id CHAR(36) NULL COMMENT 'Optional Keycloak subject UUID of the landlord',
    MODIFY COLUMN time_slot_id CHAR(36) NULL COMMENT 'Optional associated visit TimeSlot UUID',
    ADD COLUMN visitor_name VARCHAR(160) NOT NULL DEFAULT 'Tenant' COMMENT 'Display name of visitor from VisitRequest' AFTER tenant_id,
    ADD COLUMN notes TEXT NULL COMMENT 'Visit scheduling notes' AFTER visitor_name,
    ADD COLUMN lock_ttl_minutes INT NOT NULL DEFAULT 0 COMMENT 'Redis lock TTL in minutes' AFTER lock_expires_at,
    ADD COLUMN lock_key VARCHAR(255) NULL COMMENT 'Redis distributed lock key' AFTER lock_ttl_minutes;

