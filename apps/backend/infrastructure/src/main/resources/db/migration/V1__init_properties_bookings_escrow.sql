-- =============================================================================
-- Migration: V1__init_properties_bookings_escrow.sql
-- Ticket:    GPWP-81 ([BE-17] Define Initial MySQL 8.4 Schema)
-- Engine:    MySQL 8.4 LTS (InnoDB, utf8mb4_0900_ai_ci)
-- Security:  Zero plaintext PII at rest. All user references use opaque
--            Keycloak OIDC subject UUIDs (owner_id, tenant_id); any optional
--            contact/payout metadata must be stored as AES-256-GCM ciphertext.
-- =============================================================================

CREATE TABLE IF NOT EXISTS properties (
    space_id                CHAR(36)       NOT NULL COMMENT 'Primary UUID identifier for the property/space',
    owner_id                CHAR(36)       NOT NULL COMMENT 'Opaque Keycloak subject UUID of the landlord (no plaintext PII)',
    title                   VARCHAR(160)   NOT NULL,
    zone                    VARCHAR(120)   NOT NULL,
    property_kind           ENUM('COMMERCIAL_RETAIL', 'RESIDENTIAL', 'WAREHOUSE_STUDIO') NOT NULL,
    monthly_rent_cents      BIGINT UNSIGNED NOT NULL,
    currency                CHAR(3)        NOT NULL DEFAULT 'USD',
    status                  ENUM('DRAFT', 'AVAILABLE', 'RENTED', 'ARCHIVED') NOT NULL DEFAULT 'DRAFT',
    listing_qr_code_id      VARCHAR(64)    NULL,
    spatial_sheet_ref       VARCHAR(64)    NULL COMMENT 'Reference to MongoDB spatial_sheets document',
    created_at              TIMESTAMP(6)   NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    updated_at              TIMESTAMP(6)   NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
    CONSTRAINT pk_properties PRIMARY KEY (space_id),
    CONSTRAINT uq_properties_qr_code UNIQUE (listing_qr_code_id),
    CONSTRAINT chk_properties_rent_positive CHECK (monthly_rent_cents > 0),
    INDEX idx_properties_owner_id (owner_id),
    INDEX idx_properties_status_zone (status, zone)
) ENGINE=InnoDB
  DEFAULT CHARSET=utf8mb4
  COLLATE=utf8mb4_0900_ai_ci
  COMMENT='Core property/space listings (INV-01, INV-05)';

CREATE TABLE IF NOT EXISTS bookings (
    booking_id              CHAR(36)       NOT NULL COMMENT 'Primary UUID identifier for the VisitRequest/Booking',
    space_id                CHAR(36)       NOT NULL COMMENT 'FK to properties.space_id',
    owner_id                CHAR(36)       NOT NULL COMMENT 'Opaque Keycloak subject UUID of the landlord',
    tenant_id               CHAR(36)       NOT NULL COMMENT 'Opaque Keycloak subject UUID of the tenant (no plaintext PII)',
    time_slot_id            CHAR(36)       NOT NULL COMMENT 'Associated visit TimeSlot UUID',
    slot_start_at           TIMESTAMP(6)   NOT NULL,
    slot_end_at             TIMESTAMP(6)   NOT NULL,
    status                  ENUM(
                                'PENDING_PAYMENT',
                                'REQUESTED',
                                'CONFIRMED',
                                'CHECKED_IN',
                                'CANCELLED_BY_TENANT',
                                'CANCELLED_BY_LANDLORD',
                                'CANCELLED_BY_CLOSURE',
                                'LANDLORD_NO_SHOW',
                                'EXPIRED'
                            )              NOT NULL DEFAULT 'PENDING_PAYMENT',
    lock_expires_at         TIMESTAMP(6)   NULL COMMENT '10-minute Redis checkout lock expiration (INV-03)',
    checkin_token_hash      CHAR(64)       NULL COMMENT 'SHA-256 hash of ephemeral bilateral QR check-in token',
    encrypted_contact_ref   VARBINARY(512) NULL COMMENT 'Optional AES-256-GCM encrypted contact reference (never plaintext PII)',
    created_at              TIMESTAMP(6)   NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    updated_at              TIMESTAMP(6)   NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
    CONSTRAINT pk_bookings PRIMARY KEY (booking_id),
    CONSTRAINT fk_bookings_space FOREIGN KEY (space_id)
        REFERENCES properties (space_id)
        ON UPDATE RESTRICT
        ON DELETE RESTRICT,
    CONSTRAINT chk_bookings_slot_window CHECK (slot_end_at > slot_start_at),
    INDEX idx_bookings_space_id (space_id),
    INDEX idx_bookings_owner_id (owner_id),
    INDEX idx_bookings_tenant_id (tenant_id),
    INDEX idx_bookings_slot_status (time_slot_id, status)
) ENGINE=InnoDB
  DEFAULT CHARSET=utf8mb4
  COLLATE=utf8mb4_0900_ai_ci
  COMMENT='Visit bookings and lifecycle state machine (INV-03, INV-04, INV-05)';

CREATE TABLE IF NOT EXISTS escrow_accounts (
    escrow_account_id        CHAR(36)       NOT NULL COMMENT 'Primary UUID identifier for escrow ledger entry',
    booking_id               CHAR(36)       NOT NULL COMMENT 'FK to bookings.booking_id',
    space_id                 CHAR(36)       NOT NULL COMMENT 'FK to properties.space_id',
    owner_id                 CHAR(36)       NOT NULL COMMENT 'Opaque Keycloak subject UUID of the property owner',
    tenant_id                CHAR(36)       NOT NULL COMMENT 'Opaque Keycloak subject UUID of the depositor',
    deposit_amount_cents     BIGINT UNSIGNED NOT NULL,
    currency                 CHAR(3)        NOT NULL DEFAULT 'USD',
    escrow_status            ENUM('HELD', 'REFUNDED_100', 'RELEASED', 'DISPUTED', 'VOIDED') NOT NULL DEFAULT 'HELD',
    stripe_payment_intent_id VARCHAR(128)   NOT NULL COMMENT 'Opaque Stripe PaymentIntent token (no PAN/PII)',
    stripe_refund_id         VARCHAR(128)   NULL COMMENT 'Opaque Stripe Refund token when 100% refunded',
    idempotency_key          VARCHAR(128)   NOT NULL,
    encrypted_payout_ref     VARBINARY(512) NULL COMMENT 'Optional AES-256-GCM encrypted payout metadata (never plaintext PII)',
    held_at                  TIMESTAMP(6)   NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    settled_at               TIMESTAMP(6)   NULL,
    created_at               TIMESTAMP(6)   NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    updated_at               TIMESTAMP(6)   NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
    CONSTRAINT pk_escrow_accounts PRIMARY KEY (escrow_account_id),
    CONSTRAINT uq_escrow_booking UNIQUE (booking_id),
    CONSTRAINT uq_escrow_payment_intent UNIQUE (stripe_payment_intent_id),
    CONSTRAINT uq_escrow_idempotency UNIQUE (idempotency_key),
    CONSTRAINT fk_escrow_booking FOREIGN KEY (booking_id)
        REFERENCES bookings (booking_id)
        ON UPDATE RESTRICT
        ON DELETE RESTRICT,
    CONSTRAINT fk_escrow_space FOREIGN KEY (space_id)
        REFERENCES properties (space_id)
        ON UPDATE RESTRICT
        ON DELETE RESTRICT,
    CONSTRAINT chk_escrow_amount_positive CHECK (deposit_amount_cents > 0),
    INDEX idx_escrow_space_id (space_id),
    INDEX idx_escrow_owner_id (owner_id),
    INDEX idx_escrow_status (escrow_status)
) ENGINE=InnoDB
  DEFAULT CHARSET=utf8mb4
  COLLATE=utf8mb4_0900_ai_ci
  COMMENT='Attendance deposit escrow accounts and 100% refund settlement tracking (INV-04)';
