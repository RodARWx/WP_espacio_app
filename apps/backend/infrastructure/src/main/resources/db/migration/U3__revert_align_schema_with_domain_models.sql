-- =============================================================================
-- Revert Migration: U3__revert_align_schema_with_domain_models.sql
-- Ticket:           GPWP-150 ([S4-DB-02])
-- =============================================================================

ALTER TABLE bookings
    DROP COLUMN lock_key,
    DROP COLUMN lock_ttl_minutes,
    DROP COLUMN notes,
    DROP COLUMN visitor_name,
    MODIFY COLUMN time_slot_id CHAR(36) NOT NULL,
    MODIFY COLUMN owner_id CHAR(36) NOT NULL;

DROP TABLE IF EXISTS time_slots;

ALTER TABLE properties
    DROP COLUMN access_spec_json,
    DROP COLUMN rooms_json;
