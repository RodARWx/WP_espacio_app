-- =============================================================================
-- Migration: V4__seed_qa_properties_and_timeslots.sql
-- Ticket:    GPWP-154 ([S4-DB-06] Validar Redis Lock, datos semilla (seed) y decision sobre Qdrant)
-- Engine:    MySQL 8.4 LTS (InnoDB, utf8mb4_0900_ai_ci)
-- Purpose:   Idempotent seed data for Local/QA smoke testing and live demos
--            (replaces the hardcoded demo property previously in InMemoryPropertyRepositoryAdapter).
-- =============================================================================

INSERT IGNORE INTO properties (
    space_id,
    owner_id,
    user_id,
    title,
    zone,
    property_kind,
    monthly_rent_cents,
    currency,
    status,
    rooms_json,
    access_spec_json,
    updated_by,
    deleted_at
) VALUES
(
    '11111111-1111-4111-8111-111111111111',
    'landlord-demo-01',
    'landlord-demo-01',
    'Local Comercial La Carolina 120m2',
    'La Carolina, Quito',
    'COMMERCIAL_RETAIL',
    145000,
    'USD',
    'AVAILABLE',
    JSON_ARRAY(
        JSON_OBJECT('name', 'Main Hall', 'length', 12.0, 'width', 10.0, 'height', 3.2)
    ),
    JSON_OBJECT('mainDoorWidth', 1.4, 'mainDoorHeight', 2.3, 'floorLevel', 0, 'hasElevator', TRUE),
    'landlord-demo-01',
    NULL
),
(
    '22222222-2222-4222-8222-222222222222',
    'landlord-demo-02',
    'landlord-demo-02',
    'Estudio Creativo Cumbaya 85m2',
    'Cumbaya, Quito',
    'WAREHOUSE_STUDIO',
    185000,
    'USD',
    'AVAILABLE',
    JSON_ARRAY(
        JSON_OBJECT('name', 'Studio Floor', 'length', 10.0, 'width', 8.5, 'height', 3.5)
    ),
    JSON_OBJECT('mainDoorWidth', 1.6, 'mainDoorHeight', 2.4, 'floorLevel', 1, 'hasElevator', TRUE),
    'landlord-demo-02',
    NULL
);

INSERT IGNORE INTO time_slots (
    time_slot_id,
    space_id,
    slot_date,
    slot_label,
    status
) VALUES
(
    'aaaa1111-1111-4111-8111-111111111101',
    '11111111-1111-4111-8111-111111111111',
    '2026-12-20',
    '0900-1000',
    'AVAILABLE'
),
(
    'aaaa1111-1111-4111-8111-111111111102',
    '11111111-1111-4111-8111-111111111111',
    '2026-12-20',
    '1000-1100',
    'AVAILABLE'
),
(
    'bbbb2222-2222-4222-8222-222222222201',
    '22222222-2222-4222-8222-222222222222',
    '2026-12-21',
    '1400-1500',
    'AVAILABLE'
),
(
    'bbbb2222-2222-4222-8222-222222222202',
    '22222222-2222-4222-8222-222222222222',
    '2026-12-21',
    '1500-1600',
    'AVAILABLE'
);
