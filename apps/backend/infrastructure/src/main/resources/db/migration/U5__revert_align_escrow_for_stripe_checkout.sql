-- Revert V5__align_escrow_for_stripe_checkout.sql
ALTER TABLE escrow_accounts
    DROP INDEX uq_escrow_checkout_session,
    DROP COLUMN stripe_checkout_session_id,
    MODIFY COLUMN held_at TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    MODIFY COLUMN stripe_payment_intent_id VARCHAR(128) NOT NULL,
    MODIFY COLUMN escrow_status ENUM('HELD', 'REFUNDED_100', 'RELEASED', 'DISPUTED', 'VOIDED') NOT NULL DEFAULT 'HELD',
    MODIFY COLUMN owner_id CHAR(36) NOT NULL;
