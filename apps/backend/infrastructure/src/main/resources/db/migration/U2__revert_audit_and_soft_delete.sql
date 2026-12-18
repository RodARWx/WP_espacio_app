-- =============================================================================
-- Migration: U2__revert_audit_and_soft_delete.sql
-- Ticket:    GPWP-128 ([BE-20.1] Audit trail & soft-delete columns in MySQL)
-- Purpose:   Reverse migration for V2__add_audit_and_soft_delete.sql
-- =============================================================================

ALTER TABLE escrow_accounts
    DROP INDEX idx_escrow_user_deleted,
    DROP COLUMN deleted_at,
    DROP COLUMN updated_by,
    DROP COLUMN status,
    DROP COLUMN user_id;

ALTER TABLE bookings
    DROP INDEX idx_bookings_user_deleted,
    MODIFY COLUMN status ENUM(
        'PENDING_PAYMENT',
        'REQUESTED',
        'CONFIRMED',
        'CHECKED_IN',
        'CANCELLED_BY_TENANT',
        'CANCELLED_BY_LANDLORD',
        'CANCELLED_BY_CLOSURE',
        'LANDLORD_NO_SHOW',
        'EXPIRED'
    ) NOT NULL DEFAULT 'PENDING_PAYMENT',
    DROP COLUMN deleted_at,
    DROP COLUMN updated_by,
    DROP COLUMN user_id;

ALTER TABLE properties
    DROP INDEX idx_properties_user_deleted,
    MODIFY COLUMN status ENUM('DRAFT', 'AVAILABLE', 'RENTED', 'ARCHIVED') NOT NULL DEFAULT 'DRAFT',
    DROP COLUMN deleted_at,
    DROP COLUMN updated_by,
    DROP COLUMN user_id;
