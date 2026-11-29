-- =============================================================================
-- Migration: U1__revert_properties_bookings_escrow.sql
-- Ticket:    GPWP-81 ([BE-17] Define Initial MySQL 8.4 Schema)
-- Purpose:   Idempotent reverse migration for V1__init_properties_bookings_escrow.sql
-- =============================================================================

DROP TABLE IF EXISTS escrow_accounts;
DROP TABLE IF EXISTS bookings;
DROP TABLE IF EXISTS properties;
