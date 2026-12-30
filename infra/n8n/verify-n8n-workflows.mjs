#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const WORKFLOW_RELATIVE_PATH =
  "infra/n8n/workflows/espacio-visit-payment-notifications.json";
export const FIXTURES_DIR_RELATIVE_PATH = "infra/n8n/fixtures";
export const EVENT_SCHEMA_RELATIVE_PATH =
  "packages/contracts/events/n8n-visit-payment-notification.schema.json";
export const TEST_WEBHOOK_SECRET = "test-only-webhook-secret";
export const TEST_FROM_EMAIL = "no-reply@example.com";

export const NODE_TYPES = {
  webhook: "n8n-nodes-base.webhook",
  code: "n8n-nodes-base.code",
  email: "n8n-nodes-base.emailSend",
  respond: "n8n-nodes-base.respondToWebhook",
};

export const EVENT_FIXTURES = [
  { file: "qa-visit-confirmed.json", environment: "qa", eventType: "visit.confirmed" },
  { file: "qa-payment-confirmed.json", environment: "qa", eventType: "payment.confirmed" },
  { file: "prod-visit-confirmed.json", environment: "prod", eventType: "visit.confirmed" },
  { file: "prod-payment-confirmed.json", environment: "prod", eventType: "payment.confirmed" },
];

export const REQUIRED_EVENT_FIELDS = [
  "eventId",
  "eventType",
  "visitId",
  "propertyId",
  "recipient",
  "environment",
  "occurredAt",
];

const COMPOSE_WIRING_REQUIREMENTS = [
  {
    file: "infra/docker/docker-compose.local.yml",
    tokens: [
      "n8nio/n8n:2.50.21",
      "N8N_WEBHOOK_SHARED_SECRET",
      "N8N_NOTIFICATION_FROM_EMAIL",
      "N8N_ENCRYPTION_KEY",
      "../n8n/workflows:/workflows:ro",
    ],
  },
  {
    file: "infra/aws/docker-compose.qa.yml",
    tokens: [
      "n8nio/n8n:2.50.21",
      "profiles: [\"n8n\"]",
      "N8N_WEBHOOK_SHARED_SECRET",
      "N8N_NOTIFICATION_FROM_EMAIL",
      "N8N_ENCRYPTION_KEY",
      "../n8n/workflows:/workflows:ro",
      "qa_n8n_data",
    ],
  },
  {
    file: "infra/aws/docker-compose.prod.yml",
    tokens: [
      "n8nio/n8n:2.50.21",
      "profiles: [\"n8n\"]",
      "N8N_WEBHOOK_SHARED_SECRET",
      "N8N_NOTIFICATION_FROM_EMAIL",
      "N8N_ENCRYPTION_KEY",
      "../n8n/workflows:/workflows:ro",
      "prod_n8n_data",
    ],
  },
];

const SECRET_PATTERNS = [
  /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/,
  /\bAKIA[0-9A-Z]{16}\b/,
  /\bghp_[A-Za-z0-9]{36}\b/,
  /\bdckr_pat_[A-Za-z0-9_-]+\b/,
  /\bsk_live_[0-9a-zA-Z]{16,}\b/,
];

function isPlainObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

export function readJson(filePath) {
  return JSON.parse(fs.readFileSync(filePath, "utf8"));
}

function findNodesByType(workflow, type) {
  return (workflow?.nodes ?? []).filter((node) => node?.type === type);
}

function scanForCredentialKeys(value, jsonPath, issues) {
  if (Array.isArray(value)) {
    value.forEach((item, index) => scanForCredentialKeys(item, `${jsonPath}[${index}]`, issues));
    return;
  }
  if (!isPlainObject(value)) return;
  for (const [key, child] of Object.entries(value)) {
    const childPath = jsonPath ? `${jsonPath}.${key}` : key;
    if (key.toLowerCase() === "credentials") {
      issues.push(`Embedded credentials object found at ${childPath}`);
    }
    scanForCredentialKeys(child, childPath, issues);
  }
}

export function collectEmbeddedCredentialIssues(workflow) {
  const issues = [];
  scanForCredentialKeys(workflow, "", issues);
  const serialized = JSON.stringify(workflow);
  for (const pattern of SECRET_PATTERNS) {
    if (pattern.test(serialized)) {
      issues.push(`Workflow JSON matches forbidden secret pattern ${pattern}`);
    }
  }
  return issues;
}

export function validateWorkflowStructure(workflow) {
  const issues = [];

  if (!isPlainObject(workflow)) {
    return ["Workflow must be a JSON object"];
  }
  if (typeof workflow.name !== "string" || workflow.name.trim().length === 0) {
    issues.push("Workflow name is required");
  }
  if (workflow.active !== false) {
    issues.push("Exported workflow must have active=false; activation happens after import and credential binding");
  }
  if (workflow.settings?.executionOrder !== "v1") {
    issues.push("Workflow settings.executionOrder must be 'v1'");
  }
  if (!Array.isArray(workflow.nodes) || workflow.nodes.length === 0) {
    issues.push("Workflow nodes array is required");
    return issues;
  }

  const names = new Set();
  const ids = new Set();
  for (const node of workflow.nodes) {
    if (!isPlainObject(node)) {
      issues.push("Every workflow node must be an object");
      continue;
    }
    if (typeof node.name !== "string" || node.name.trim().length === 0) {
      issues.push("Every workflow node requires a non-empty name");
    } else if (names.has(node.name)) {
      issues.push(`Duplicate node name: ${node.name}`);
    } else {
      names.add(node.name);
    }
    if (typeof node.id !== "string" || node.id.trim().length === 0) {
      issues.push(`Node ${node.name ?? "<unnamed>"} requires an id`);
    } else if (ids.has(node.id)) {
      issues.push(`Duplicate node id: ${node.id}`);
    } else {
      ids.add(node.id);
    }
    if (typeof node.type !== "string" || node.type.trim().length === 0) {
      issues.push(`Node ${node.name ?? "<unnamed>"} requires a type`);
    }
    if (typeof node.typeVersion !== "number") {
      issues.push(`Node ${node.name ?? "<unnamed>"} requires a numeric typeVersion`);
    }
  }

  const byType = {};
  for (const [key, type] of Object.entries(NODE_TYPES)) {
    const matches = findNodesByType(workflow, type);
    if (matches.length !== 1) {
      issues.push(`Expected exactly one ${type} node, found ${matches.length}`);
    } else {
      byType[key] = matches[0];
    }
  }
  if (workflow.nodes.length !== Object.keys(NODE_TYPES).length) {
    issues.push(
      `Minimal workflow must contain exactly ${Object.keys(NODE_TYPES).length} nodes (webhook, code, email, respond)`
    );
  }

  if (byType.webhook) {
    const params = byType.webhook.parameters ?? {};
    if (params.httpMethod !== "POST") {
      issues.push("Webhook node must accept POST requests");
    }
    if (typeof params.path !== "string" || !/^[a-z0-9][a-z0-9-]{1,63}$/.test(params.path)) {
      issues.push("Webhook path must be a lowercase slug using letters, digits, and hyphens");
    }
    if (params.responseMode !== "responseNode") {
      issues.push("Webhook node must use responseMode='responseNode'");
    }
    if (typeof byType.webhook.webhookId !== "string" || byType.webhook.webhookId.length === 0) {
      issues.push("Webhook node requires a stable webhookId");
    }
  }

  if (byType.code) {
    const params = byType.code.parameters ?? {};
    const jsCode = params.jsCode;
    if (params.mode !== "runOnceForEachItem") {
      issues.push("Code node must use mode='runOnceForEachItem' so $json is the webhook item");
    }
    if (typeof jsCode !== "string" || jsCode.trim().length === 0) {
      issues.push("Code node requires non-empty jsCode");
    } else {
      const requiredCodeTokens = [
        "$env.N8N_WEBHOOK_SHARED_SECRET",
        "x-webhook-secret",
        "throw new Error",
        "payment.confirmed",
        "visit.confirmed",
        "notification",
      ];
      for (const token of requiredCodeTokens) {
        if (!jsCode.includes(token)) {
          issues.push(`Code node jsCode must include ${token}`);
        }
      }
      if (/\bprocess\.env\b/.test(jsCode)) {
        issues.push("Code node must use $env instead of process.env");
      }
      if (/\brequire\s*\(|\bimport\s+/.test(jsCode)) {
        issues.push("Code node must be self-contained without require/import statements");
      }
    }
  }

  if (byType.email) {
    const params = byType.email.parameters ?? {};
    const expectedExpressions = {
      fromEmail: "$env.N8N_NOTIFICATION_FROM_EMAIL",
      toEmail: "$json.notification.to",
      subject: "$json.notification.subject",
      text: "$json.notification.text",
    };
    for (const [field, token] of Object.entries(expectedExpressions)) {
      if (typeof params[field] !== "string" || !params[field].includes(token)) {
        issues.push(`Email node parameter '${field}' must reference ${token}`);
      }
    }
    if (params.emailFormat !== "text") {
      issues.push("Email node must set emailFormat='text' (v2.1 default is 'html')");
    }
  }

  if (byType.respond) {
    const params = byType.respond.parameters ?? {};
    if (params.respondWith !== "json") {
      issues.push("Respond to Webhook node must use respondWith='json'");
    }
    const body = typeof params.responseBody === "string" ? params.responseBody : "";
    for (const token of [
      "$json.eventId",
      "$json.eventType",
      "$json.environment",
      "$json.notification.channel",
    ]) {
      if (!body.includes(token)) {
        issues.push(`Respond to Webhook responseBody must include ${token}`);
      }
    }
    for (const forbiddenToken of ["$json.notification.to", "$json.notification.text"]) {
      if (body.includes(forbiddenToken)) {
        issues.push(`Respond to Webhook responseBody must not expose ${forbiddenToken}`);
      }
    }
  }

  if (byType.webhook && byType.code && byType.email && byType.respond) {
    const expectedChain = [byType.webhook, byType.code, byType.email, byType.respond];
    const connections = isPlainObject(workflow.connections) ? workflow.connections : {};
    const allowedSources = new Set(expectedChain.slice(0, -1).map((node) => node.name));

    for (const source of Object.keys(connections)) {
      if (!allowedSources.has(source)) {
        issues.push(`Unexpected or cyclic connection source: ${source}`);
      }
    }

    for (let index = 0; index < expectedChain.length - 1; index += 1) {
      const current = expectedChain[index];
      const next = expectedChain[index + 1];
      const mainOutput = connections?.[current.name]?.main;
      if (
        !Array.isArray(mainOutput) ||
        mainOutput.length !== 1 ||
        !Array.isArray(mainOutput[0]) ||
        mainOutput[0].length !== 1
      ) {
        issues.push(`Node '${current.name}' must have exactly one main output to '${next.name}'`);
        continue;
      }
      const target = mainOutput[0][0];
      if (target?.node !== next.name || target?.type !== "main" || target?.index !== 0) {
        issues.push(`Connection from '${current.name}' must target '${next.name}' (main:0)`);
      }
    }
    if (connections?.[byType.respond.name] !== undefined) {
      issues.push("Respond to Webhook node must be the terminal node of the workflow");
    }
  }

  issues.push(...collectEmbeddedCredentialIssues(workflow));
  return issues;
}

export function assertWorkflowStructure(workflow) {
  const issues = validateWorkflowStructure(workflow);
  if (issues.length > 0) {
    throw new Error(`Invalid n8n workflow structure: ${issues.join("; ")}`);
  }
}

export function compileCodeNode(workflow) {
  const codeNode = findNodesByType(workflow, NODE_TYPES.code)[0];
  const jsCode = codeNode?.parameters?.jsCode;
  if (typeof jsCode !== "string" || jsCode.trim().length === 0) {
    throw new Error("Workflow has no Code node jsCode to execute");
  }
  return new Function("$json", "$env", jsCode);
}

export function executeCodeNode(workflow, event, env = {}) {
  const fn = compileCodeNode(workflow);
  const result = fn(event, env);
  if (!isPlainObject(result) || !isPlainObject(result.json)) {
    throw new Error("Code node must return an object shaped as { json: { ... } }");
  }
  return result.json;
}

export function validateEventPayload(payload) {
  const issues = [];
  if (!isPlainObject(payload)) {
    return ["Event payload must be a JSON object"];
  }
  for (const field of REQUIRED_EVENT_FIELDS) {
    if (typeof payload[field] !== "string" || payload[field].trim().length === 0) {
      issues.push(`Missing required string field: ${field}`);
    }
  }
  if (!["visit.confirmed", "payment.confirmed"].includes(payload.eventType)) {
    issues.push(`Unsupported eventType: ${payload.eventType}`);
  }
  if (!["local", "qa", "prod"].includes(payload.environment)) {
    issues.push(`Unsupported environment: ${payload.environment}`);
  }
  if (
    typeof payload.recipient === "string" &&
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(payload.recipient)
  ) {
    issues.push(`Invalid recipient email: ${payload.recipient}`);
  }
  if (
    typeof payload.occurredAt === "string" &&
    Number.isNaN(Date.parse(payload.occurredAt))
  ) {
    issues.push(`Invalid occurredAt timestamp: ${payload.occurredAt}`);
  }
  if (payload.eventType === "payment.confirmed") {
    if (typeof payload.amount !== "number" || !Number.isFinite(payload.amount) || payload.amount < 0) {
      issues.push("payment.confirmed requires a numeric non-negative amount");
    }
    if (typeof payload.currency !== "string" || !/^[A-Z]{3}$/.test(payload.currency)) {
      issues.push("payment.confirmed requires a 3-letter uppercase ISO currency code");
    }
  }
  return issues;
}

export function loadFixturePayload(rootDir, fileName) {
  return readJson(path.join(rootDir, FIXTURES_DIR_RELATIVE_PATH, fileName));
}

export function simulateWebhookEvent(workflow, payload, options = {}) {
  const secret = options.secret ?? TEST_WEBHOOK_SECRET;
  const configuredSecret = options.configuredSecret ?? TEST_WEBHOOK_SECRET;
  const fromEmail = options.fromEmail ?? TEST_FROM_EMAIL;
  const extraHeaders = isPlainObject(options.headers) ? options.headers : {};
  const event = {
    headers: {
      "content-type": "application/json",
      "x-webhook-secret": secret,
      ...extraHeaders,
    },
    body: payload,
  };
  return executeCodeNode(workflow, event, {
    N8N_WEBHOOK_SHARED_SECRET: configuredSecret,
    N8N_NOTIFICATION_FROM_EMAIL: fromEmail,
  });
}

function verifyComposeWiring(rootDir) {
  const issues = [];
  for (const requirement of COMPOSE_WIRING_REQUIREMENTS) {
    const filePath = path.join(rootDir, requirement.file);
    if (!fs.existsSync(filePath)) {
      issues.push(`Missing compose file: ${requirement.file}`);
      continue;
    }
    const content = fs.readFileSync(filePath, "utf8");
    for (const token of requirement.tokens) {
      if (!content.includes(token)) {
        issues.push(`${requirement.file} is missing n8n wiring token: ${token}`);
      }
    }
  }
  return issues;
}

export function verifyWorkflowContract(rootDir = process.cwd()) {
  const checks = [];
  const addCheck = (id, status, detail) => checks.push({ id, status, detail });
  const pass = (id, detail) => addCheck(id, "PASS", detail);
  const fail = (id, detail) => addCheck(id, "FAIL", detail);

  const workflowPath = path.join(rootDir, WORKFLOW_RELATIVE_PATH);
  let workflow;
  try {
    workflow = readJson(workflowPath);
    pass("workflow-json", `Loaded ${WORKFLOW_RELATIVE_PATH}`);
  } catch (error) {
    fail("workflow-json", `Unable to load workflow JSON: ${error.message}`);
    return { status: "FAIL", checks };
  }

  const structureIssues = validateWorkflowStructure(workflow);
  if (structureIssues.length > 0) {
    fail("workflow-structure", structureIssues.join("; "));
  } else {
    pass(
      "workflow-structure",
      "Valid 4-node workflow: Webhook -> Code -> Send Email -> Respond to Webhook with secret validation"
    );
  }

  try {
    const schema = readJson(path.join(rootDir, EVENT_SCHEMA_RELATIVE_PATH));
    const schemaIssues = [];
    const required = Array.isArray(schema.required) ? schema.required : [];
    for (const field of REQUIRED_EVENT_FIELDS) {
      if (!required.includes(field)) {
        schemaIssues.push(`Schema required[] is missing ${field}`);
      }
    }
    const eventTypeEnum = schema.properties?.eventType?.enum ?? [];
    for (const eventType of ["visit.confirmed", "payment.confirmed"]) {
      if (!eventTypeEnum.includes(eventType)) {
        schemaIssues.push(`Schema eventType enum is missing ${eventType}`);
      }
    }
    const environmentEnum = schema.properties?.environment?.enum ?? [];
    for (const environment of ["local", "qa", "prod"]) {
      if (!environmentEnum.includes(environment)) {
        schemaIssues.push(`Schema environment enum is missing ${environment}`);
      }
    }
    if (!Array.isArray(schema.allOf) || schema.allOf.length === 0) {
      schemaIssues.push("Schema must enforce payment.confirmed amount/currency requirements via allOf");
    }
    if (schemaIssues.length > 0) {
      fail("event-contract-schema", schemaIssues.join("; "));
    } else {
      pass("event-contract-schema", `Validated ${EVENT_SCHEMA_RELATIVE_PATH}`);
    }
  } catch (error) {
    fail("event-contract-schema", `Unable to load event schema: ${error.message}`);
  }

  const fixturePayloads = new Map();
  for (const fixture of EVENT_FIXTURES) {
    const checkId = `fixture-${fixture.file.replace(/\.json$/, "")}`;
    try {
      const payload = loadFixturePayload(rootDir, fixture.file);
      fixturePayloads.set(fixture.file, payload);
      const issues = validateEventPayload(payload);
      if (payload.environment !== fixture.environment) {
        issues.push(
          `Fixture environment '${payload.environment}' does not match expected '${fixture.environment}'`
        );
      }
      if (payload.eventType !== fixture.eventType) {
        issues.push(
          `Fixture eventType '${payload.eventType}' does not match expected '${fixture.eventType}'`
        );
      }
      if (issues.length > 0) {
        fail(checkId, issues.join("; "));
        continue;
      }

      const output = simulateWebhookEvent(workflow, payload);
      const assertions = [
        output.eventId === payload.eventId,
        output.eventType === payload.eventType,
        output.environment === payload.environment,
        output.visitId === payload.visitId,
        output.propertyId === payload.propertyId,
        output.notification?.channel === "email",
        output.notification?.to === payload.recipient,
      ];
      const expectedPrefix = payload.environment === "prod" ? "[ESPACIO]" : `[ESPACIO ${payload.environment.toUpperCase()}]`;
      assertions.push(output.notification?.subject?.startsWith(expectedPrefix));
      assertions.push(output.notification?.subject?.includes(payload.visitId));
      assertions.push(output.notification?.text?.includes(`Evento: ${payload.eventType}`));
      assertions.push(output.notification?.text?.includes(`Ambiente: ${payload.environment}`));
      assertions.push(output.notification?.text?.includes(`Propiedad: ${payload.propertyId}`));
      if (fixture.eventType === "payment.confirmed") {
        assertions.push(output.notification?.subject?.includes("Pago confirmado"));
        assertions.push(
          output.notification?.text?.includes(
            `Monto: ${Number(payload.amount).toFixed(2)} ${payload.currency}`
          )
        );
      } else {
        assertions.push(output.notification?.subject?.includes("Visita confirmada"));
        assertions.push(!output.notification?.text?.includes("Monto:"));
      }
      if (assertions.some((assertion) => !assertion)) {
        fail(checkId, `Simulated ${fixture.environment} ${fixture.eventType} output did not match expectations`);
      } else {
        pass(
          checkId,
          `Simulated ${fixture.environment} ${fixture.eventType} webhook produced notification for ${payload.recipient}`
        );
      }
    } catch (error) {
      fail(checkId, error.message);
    }
  }

  const qaVisit = fixturePayloads.get("qa-visit-confirmed.json");
  const qaPayment = fixturePayloads.get("qa-payment-confirmed.json");

  if (qaVisit) {
    const runNegative = (id, fn, expectedPattern, detail) => {
      try {
        const result = fn();
        fail(id, `Expected rejection matching ${expectedPattern} but received ${JSON.stringify(result)}`);
      } catch (error) {
        if (expectedPattern.test(error.message)) {
          pass(id, detail);
        } else {
          fail(id, `Expected rejection matching ${expectedPattern}, got: ${error.message}`);
        }
      }
    };

    runNegative(
      "security-unauthorized-secret",
      () => simulateWebhookEvent(workflow, qaVisit, { secret: "wrong-secret" }),
      /Unauthorized webhook/,
      "Webhook rejects invalid x-webhook-secret header"
    );
    runNegative(
      "security-missing-secret",
      () => simulateWebhookEvent(workflow, qaVisit, { headers: { "x-webhook-secret": "" } }),
      /Unauthorized webhook/,
      "Webhook rejects missing x-webhook-secret header"
    );
    runNegative(
      "validation-unsupported-event",
      () => simulateWebhookEvent(workflow, { ...qaVisit, eventType: "visit.cancelled" }),
      /Unsupported eventType/,
      "Workflow rejects unsupported eventType values"
    );
    runNegative(
      "validation-missing-required-fields",
      () => simulateWebhookEvent(workflow, { ...qaVisit, eventId: "" }),
      /Missing required fields/,
      "Workflow rejects payloads missing required fields"
    );
    runNegative(
      "validation-invalid-email",
      () => simulateWebhookEvent(workflow, { ...qaVisit, recipient: "not-an-email" }),
      /Invalid recipient email/,
      "Workflow rejects malformed recipient emails"
    );
    runNegative(
      "validation-unsupported-environment",
      () => simulateWebhookEvent(workflow, { ...qaVisit, environment: "staging" }),
      /Unsupported environment/,
      "Workflow rejects unknown environments"
    );
  }

  if (qaPayment) {
    try {
      simulateWebhookEvent(workflow, { ...qaPayment, amount: undefined, currency: undefined });
      fail(
        "validation-payment-requires-amount",
        "Expected payment.confirmed without amount/currency to be rejected"
      );
    } catch (error) {
      if (/numeric non-negative amount/.test(error.message)) {
        pass(
          "validation-payment-requires-amount",
          "payment.confirmed events require numeric amount and ISO currency"
        );
      } else {
        fail("validation-payment-requires-amount", `Unexpected error: ${error.message}`);
      }
    }
  }

  const credentialIssues = collectEmbeddedCredentialIssues(workflow);
  if (credentialIssues.length > 0) {
    fail("secret-hygiene", credentialIssues.join("; "));
  } else {
    pass("secret-hygiene", "Workflow JSON contains no credentials objects or hardcoded secret patterns");
  }

  const composeIssues = verifyComposeWiring(rootDir);
  if (composeIssues.length > 0) {
    fail("compose-wiring", composeIssues.join("; "));
  } else {
    pass(
      "compose-wiring",
      "n8n 2.50.21 service and webhook env wiring present in local, QA, and PROD compose manifests"
    );
  }

  const failed = checks.filter((check) => check.status !== "PASS").length;
  return {
    status: failed === 0 ? "PASS" : "FAIL",
    checks,
  };
}

export function formatContractReport(report) {
  const lines = report.checks.map((check) => `[${check.status}] ${check.id}: ${check.detail}`);
  const failed = report.checks.filter((check) => check.status !== "PASS").length;
  lines.push(
    `Summary: ${report.checks.length - failed}/${report.checks.length} passed, ${failed} failed. n8n workflow contract: ${report.status}`
  );
  return { text: lines.join("\n"), failed };
}

const isMain =
  process.argv[1] &&
  path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isMain) {
  const args = process.argv.slice(2);
  const rootIndex = args.indexOf("--root");
  const rootDir =
    rootIndex >= 0 && args[rootIndex + 1] ? path.resolve(args[rootIndex + 1]) : process.cwd();
  const report = verifyWorkflowContract(rootDir);
  const formatted = formatContractReport(report);
  console.log(formatted.text);
  process.exitCode = formatted.failed > 0 ? 1 : 0;
}
