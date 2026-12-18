// =============================================================================
// MongoDB 7.0 Initialization & Schema Validation Script
// Ticket: GPWP-82 ([BE-18] Define Initial MongoDB Schema: Spatial Sheets, Audit Log)
// Applied by DEVOPS-16 via /docker-entrypoint-initdb.d mount in docker-compose.local.yml
// =============================================================================

const dbName = process.env.MONGO_INITDB_DATABASE || "espacio_db";
const targetDb = db.getSiblingDB(dbName);

function ensureCollectionWithValidator(name, validator) {
  const existing = targetDb.getCollectionNames();
  if (!existing.includes(name)) {
    targetDb.createCollection(name, {
      validator,
      validationLevel: "strict",
      validationAction: "error"
    });
  } else {
    targetDb.runCommand({
      collMod: name,
      validator,
      validationLevel: "strict",
      validationAction: "error"
    });
  }
}

const spatialSheetsValidator = {
  $jsonSchema: {
    bsonType: "object",
    required: ["propertyId", "userId", "propertyKind", "location", "rooms", "accessSpecs", "status", "createdAt", "updatedAt"],
    properties: {
      propertyId: {
        bsonType: "string",
        description: "UUID matching MySQL properties.space_id"
      },
      userId: {
        bsonType: "string",
        minLength: 1,
        description: "Opaque Keycloak subject UUID of record creator (BE-20.2)"
      },
      propertyKind: {
        enum: ["COMMERCIAL_RETAIL", "RESIDENTIAL", "WAREHOUSE_STUDIO"],
        description: "Property classification"
      },
      location: {
        bsonType: "object",
        required: ["type", "coordinates"],
        properties: {
          type: { enum: ["Point"] },
          coordinates: {
            bsonType: "array",
            minItems: 2,
            maxItems: 2,
            items: { bsonType: ["double", "int", "decimal"] },
            description: "[longitude, latitude] in WGS84"
          }
        }
      },
      rooms: {
        bsonType: "array",
        minItems: 1,
        items: {
          bsonType: "object",
          required: ["name", "length", "width", "height", "usableArea"],
          properties: {
            name: { bsonType: "string", minLength: 1 },
            length: { bsonType: ["double", "int", "decimal"], minimum: 0, exclusiveMinimum: true },
            width: { bsonType: ["double", "int", "decimal"], minimum: 0, exclusiveMinimum: true },
            height: { bsonType: ["double", "int", "decimal"], minimum: 0, exclusiveMinimum: true },
            usableArea: { bsonType: ["double", "int", "decimal"], minimum: 0, exclusiveMinimum: true }
          }
        }
      },
      accessSpecs: {
        bsonType: "object",
        required: ["mainDoorWidth", "mainDoorHeight", "floorLevel", "hasElevator"],
        properties: {
          mainDoorWidth: { bsonType: ["double", "int", "decimal"], minimum: 0, exclusiveMinimum: true },
          mainDoorHeight: { bsonType: ["double", "int", "decimal"], minimum: 0, exclusiveMinimum: true },
          windowWidth: { bsonType: ["double", "int", "decimal"], minimum: 0 },
          windowHeight: { bsonType: ["double", "int", "decimal"], minimum: 0 },
          floorLevel: { bsonType: "int" },
          hasElevator: { bsonType: "bool" }
        }
      },
      referenceSketch: {
        bsonType: ["object", "null"],
        properties: {
          url: { bsonType: "string" },
          mimeType: { bsonType: "string" }
        }
      },
      listingQrCode: {
        bsonType: ["object", "null"],
        properties: {
          codeId: { bsonType: "string" },
          landingUrl: { bsonType: "string" }
        }
      },
      status: {
        enum: ["ACTIVE", "DELETED"],
        description: "Logical soft-delete status (physical DELETE prohibited)"
      },
      createdAt: { bsonType: "date" },
      updatedAt: { bsonType: "date" },
      updatedBy: {
        bsonType: ["string", "null"],
        description: "Opaque Keycloak subject UUID of last modifier"
      },
      deletedAt: {
        bsonType: ["date", "null"],
        description: "Logical soft-delete timestamp (null when active)"
      }
    }
  }
};

const domainAuditLogsValidator = {
  $jsonSchema: {
    bsonType: "object",
    required: ["aggregateType", "aggregateId", "eventType", "actorId", "userId", "status", "occurredAt", "createdAt", "updatedAt"],
    properties: {
      aggregateType: {
        enum: ["Property", "VisitRequest", "EscrowAccount", "TimeSlot"],
        description: "Bounded context aggregate type"
      },
      aggregateId: { bsonType: "string", minLength: 1 },
      eventType: { bsonType: "string", minLength: 1 },
      actorId: { bsonType: "string", description: "Opaque Keycloak subject UUID (zero plaintext PII)" },
      userId: { bsonType: "string", minLength: 1, description: "Opaque Keycloak subject UUID of record creator" },
      status: {
        enum: ["ACTIVE", "DELETED"],
        description: "Logical soft-delete status (physical DELETE prohibited)"
      },
      occurredAt: { bsonType: "date" },
      createdAt: { bsonType: "date" },
      updatedAt: { bsonType: "date" },
      updatedBy: { bsonType: ["string", "null"] },
      deletedAt: { bsonType: ["date", "null"] },
      metadata: { bsonType: "object" }
    }
  }
};

ensureCollectionWithValidator("spatial_sheets", spatialSheetsValidator);
targetDb.spatial_sheets.createIndex({ propertyId: 1 }, { unique: true, name: "uq_spatial_sheets_property_id" });
targetDb.spatial_sheets.createIndex({ location: "2dsphere" }, { name: "idx_spatial_sheets_location_2dsphere" });
targetDb.spatial_sheets.createIndex(
  { "accessSpecs.mainDoorWidth": 1, "accessSpecs.mainDoorHeight": 1 },
  { name: "idx_spatial_sheets_door_clearance" }
);
targetDb.spatial_sheets.createIndex({ propertyKind: 1 }, { name: "idx_spatial_sheets_kind" });
targetDb.spatial_sheets.createIndex({ userId: 1, deletedAt: 1 }, { name: "idx_spatial_sheets_user_deleted" });
targetDb.spatial_sheets.createIndex({ status: 1, deletedAt: 1 }, { name: "idx_spatial_sheets_status_deleted" });

ensureCollectionWithValidator("domain_audit_logs", domainAuditLogsValidator);
targetDb.domain_audit_logs.createIndex(
  { occurredAt: 1 },
  { expireAfterSeconds: 31536000, name: "ttl_domain_audit_logs_365d" }
);
targetDb.domain_audit_logs.createIndex(
  { aggregateType: 1, aggregateId: 1, occurredAt: -1 },
  { name: "idx_domain_audit_logs_aggregate_timeline" }
);
targetDb.domain_audit_logs.createIndex(
  { status: 1, deletedAt: 1 },
  { name: "idx_domain_audit_logs_status_deleted" }
);

print("ESPACIO MongoDB schemas and indexes initialized for database: " + dbName);
