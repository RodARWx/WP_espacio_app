-- =============================================================================
-- Revert Migration: U3__revert_align_schema_with_domain_models.sql
-- Ticket:           GPWP-150 ([S4-DB-02])
-- =============================================================================

UPDATE bookings
SET owner_id = COALESCE(owner_id, '00000000-0000-0000-0000-000000000000'),
    time_slot_id = COALESCE(time_slot_id, '00000000-0000-0000-0000-000000000000')
WHERE owner_id IS NULL OR time_slot_id IS NULL;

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
