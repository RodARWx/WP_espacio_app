-- =============================================================================
-- Migration: V2__add_audit_and_soft_delete.sql
-- Ticket:    GPWP-128 ([BE-20.1] Audit trail & soft-delete columns in MySQL)
-- Engine:    MySQL 8.4 LTS (InnoDB, utf8mb4_0900_ai_ci)
-- Purpose:   Adds user_id, updated_by, deleted_at, and soft-delete status
--            across properties, bookings, and escrow_accounts. Physical DELETE
--            operations are prohibited by application/repository contracts.
-- =============================================================================

ALTER TABLE properties
    ADD COLUMN user_id CHAR(36) NOT NULL COMMENT 'Opaque Keycloak subject UUID of creator/owner' AFTER owner_id,
    ADD COLUMN updated_by CHAR(36) NULL COMMENT 'Opaque Keycloak subject UUID of last modifier' AFTER updated_at,
    ADD COLUMN deleted_at TIMESTAMP(6) NULL COMMENT 'Logical soft-delete timestamp (NULL = active)' AFTER updated_by,
    MODIFY COLUMN status ENUM('DRAFT', 'AVAILABLE', 'RENTED', 'ARCHIVED', 'DELETED') NOT NULL DEFAULT 'DRAFT',
    ADD INDEX idx_properties_user_deleted (user_id, deleted_at);

ALTER TABLE bookings
    ADD COLUMN user_id CHAR(36) NOT NULL COMMENT 'Opaque Keycloak subject UUID of booking creator' AFTER tenant_id,
    ADD COLUMN updated_by CHAR(36) NULL COMMENT 'Opaque Keycloak subject UUID of last modifier' AFTER updated_at,
    ADD COLUMN deleted_at TIMESTAMP(6) NULL COMMENT 'Logical soft-delete timestamp (NULL = active)' AFTER updated_by,
    MODIFY COLUMN status ENUM(
        'PENDING_PAYMENT',
        'REQUESTED',
        'CONFIRMED',
        'CHECKED_IN',
        'CANCELLED_BY_TENANT',
        'CANCELLED_BY_LANDLORD',
        'CANCELLED_BY_CLOSURE',
        'LANDLORD_NO_SHOW',
        'EXPIRED',
        'DELETED'
    ) NOT NULL DEFAULT 'PENDING_PAYMENT',
    ADD INDEX idx_bookings_user_deleted (user_id, deleted_at);

ALTER TABLE escrow_accounts
    ADD COLUMN user_id CHAR(36) NOT NULL COMMENT 'Opaque Keycloak subject UUID of record creator' AFTER tenant_id,
    ADD COLUMN status ENUM('ACTIVE', 'DELETED') NOT NULL DEFAULT 'ACTIVE' COMMENT 'Logical record lifecycle status' AFTER escrow_status,
    ADD COLUMN updated_by CHAR(36) NULL COMMENT 'Opaque Keycloak subject UUID of last modifier' AFTER updated_at,
    ADD COLUMN deleted_at TIMESTAMP(6) NULL COMMENT 'Logical soft-delete timestamp (NULL = active)' AFTER updated_by,
    ADD INDEX idx_escrow_user_deleted (user_id, deleted_at);
