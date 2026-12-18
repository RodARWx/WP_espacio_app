# MySQL 8.4 Initial Schema Migrations (`GPWP-81` / `BE-17`)

- **Forward Migration:** `V1__init_properties_bookings_escrow.sql`
- **Reverse Migration:** `U1__revert_properties_bookings_escrow.sql`

## Tables & Constraints
1. `properties`: PK `space_id`, indexes on `owner_id` and `(status, zone)`.
2. `bookings`: PK `booking_id`, FK `space_id -> properties(space_id)`, indexes on `space_id`, `owner_id`, `tenant_id`, and `(time_slot_id, status)`.
3. `escrow_accounts`: PK `escrow_account_id`, FKs `booking_id -> bookings(booking_id)` and `space_id -> properties(space_id)`, unique constraints on `booking_id`, `stripe_payment_intent_id`, `idempotency_key`, and indexes on `space_id` and `owner_id`.

## Security & PII Protection at Rest
- Zero plaintext PII columns exist in any table (`email`, `phone`, `full_name`, or `national_id` are never stored here).
- User identities are referenced exclusively via opaque Keycloak subject UUIDs (`owner_id`, `tenant_id`).
- Payment references use Stripe tokens (`stripe_payment_intent_id`, `stripe_refund_id`); any optional contact or payout metadata columns (`encrypted_contact_ref`, `encrypted_payout_ref`) are `VARBINARY(512)` AES-256-GCM ciphertext fields.

## Idempotency Note
`CREATE TABLE IF NOT EXISTS` and `DROP TABLE IF EXISTS` ensure both forward and reverse scripts can be re-executed safely.
