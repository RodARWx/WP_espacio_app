-- =============================================================================
-- Migration: V5__align_escrow_for_stripe_checkout.sql
-- Ticket:    GPWP-182 ([S5-BE-02] Stripe Test Mode Checkout, Webhook & Refund)
-- Engine:    MySQL 8.4 LTS (InnoDB, utf8mb4_0900_ai_ci)
-- Purpose:   Aligns escrow_accounts with Checkout Session lifecycle so a row
--            can be created in PENDING state before Stripe sends the
--            PaymentIntent ID in checkout.session.completed.
-- =============================================================================

ALTER TABLE escrow_accounts
    MODIFY COLUMN owner_id CHAR(36) NULL COMMENT 'Optional Keycloak subject UUID of the property owner',
    MODIFY COLUMN escrow_status ENUM(
        'PENDING',
        'HELD',
        'REFUNDED_100',
        'RELEASED',
        'DISPUTED',
        'VOIDED'
    ) NOT NULL DEFAULT 'PENDING',
    MODIFY COLUMN stripe_payment_intent_id VARCHAR(128) NULL COMMENT 'Opaque Stripe PaymentIntent ID populated upon webhook confirmation',
    MODIFY COLUMN held_at TIMESTAMP(6) NULL COMMENT 'Timestamp when payment webhook confirmed funds held',
    ADD COLUMN stripe_checkout_session_id VARCHAR(128) NULL COMMENT 'Opaque Stripe Checkout Session ID (cs_...)' AFTER escrow_status,
    ADD CONSTRAINT uq_escrow_checkout_session UNIQUE (stripe_checkout_session_id);
