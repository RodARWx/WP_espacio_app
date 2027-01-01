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
  if: "n8n-nodes-base.if",
  email: "n8n-nodes-base.emailSend",
  respond: "n8n-nodes-base.respondToWebhook",
};

export const WORKFLOW_NODES = {
  webhook: "Webhook - Visit or Payment Event",
  code: "Validate Event and Build Notification",
  authorizedIf: "Is Authorized?",
  validIf: "Is Valid Payload?",
  email: "Send Notification Email",
  respondAccepted: "Respond Accepted",
  respondUnauthorized: "Respond Unauthorized",
  respondBadRequest: "Respond Bad Request",
};

const EXPECTED_NODE_TYPES = new Map([
  [WORKFLOW_NODES.webhook, NODE_TYPES.webhook],
  [WORKFLOW_NODES.code, NODE_TYPES.code],
  [WORKFLOW_NODES.authorizedIf, NODE_TYPES.if],
  [WORKFLOW_NODES.validIf, NODE_TYPES.if],
  [WORKFLOW_NODES.email, NODE_TYPES.email],
  [WORKFLOW_NODES.respondAccepted, NODE_TYPES.respond],
  [WORKFLOW_NODES.respondUnauthorized, NODE_TYPES.respond],
  [WORKFLOW_NODES.respondBadRequest, NODE_TYPES.respond],
]);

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

  const nodeByName = new Map();
  for (const node of workflow.nodes) {
    if (isPlainObject(node) && typeof node.name === "string") {
      nodeByName.set(node.name, node);
    }
  }
  for (const [name, type] of EXPECTED_NODE_TYPES) {
    const node = nodeByName.get(name);
    if (!node) {
      issues.push(`Missing expected node '${name}' (${type})`);
    } else if (node.type !== type) {
      issues.push(`Node '${name}' must have type ${type}, found ${node.type}`);
    }
  }
  for (const node of workflow.nodes) {
    if (isPlainObject(node) && typeof node.name === "string" && !EXPECTED_NODE_TYPES.has(node.name)) {
      issues.push(`Unexpected node in minimal workflow: ${node.name}`);
    }
  }
  if (workflow.nodes.length !== EXPECTED_NODE_TYPES.size) {
    issues.push(
      `Minimal workflow must contain exactly ${EXPECTED_NODE_TYPES.size} nodes (webhook, code, 2 IF gates, email, 3 respond nodes)`
    );
  }

  const webhookNode = nodeByName.get(WORKFLOW_NODES.webhook);
  const codeNode = nodeByName.get(WORKFLOW_NODES.code);
  const authorizedIfNode = nodeByName.get(WORKFLOW_NODES.authorizedIf);
  const validIfNode = nodeByName.get(WORKFLOW_NODES.validIf);
  const emailNode = nodeByName.get(WORKFLOW_NODES.email);
  const respondAcceptedNode = nodeByName.get(WORKFLOW_NODES.respondAccepted);
  const respondUnauthorizedNode = nodeByName.get(WORKFLOW_NODES.respondUnauthorized);
  const respondBadRequestNode = nodeByName.get(WORKFLOW_NODES.respondBadRequest);

  if (webhookNode) {
    const params = webhookNode.parameters ?? {};
    if (params.httpMethod !== "POST") {
      issues.push("Webhook node must accept POST requests");
    }
    if (typeof params.path !== "string" || !/^[a-z0-9][a-z0-9-]{1,63}$/.test(params.path)) {
      issues.push("Webhook path must be a lowercase slug using letters, digits, and hyphens");
    }
    if (params.responseMode !== "responseNode") {
      issues.push("Webhook node must use responseMode='responseNode'");
    }
    if (typeof webhookNode.webhookId !== "string" || webhookNode.webhookId.length === 0) {
      issues.push("Webhook node requires a stable webhookId");
    }
  }

  if (codeNode) {
    const params = codeNode.parameters ?? {};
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
        "constantTimeEqual",
        "payment.confirmed",
        "visit.confirmed",
        "notification",
        "authorized",
        "valid",
        "statusCode",
        'typeof body.amount !== "number"',
      ];
      for (const token of requiredCodeTokens) {
        if (!jsCode.includes(token)) {
          issues.push(`Code node jsCode must include ${token}`);
        }
      }
      if (/\bthrow new Error\b/.test(jsCode)) {
        issues.push(
          "Code node must return structured 401/400 results instead of throwing (avoids HTTP 500 responses)"
        );
      }
      if (/Number\s*\(\s*body\.amount\s*\)/.test(jsCode)) {
        issues.push("Code node must not coerce payment amount with Number(body.amount)");
      }
      if (/\bprocess\.env\b/.test(jsCode)) {
        issues.push("Code node must use $env instead of process.env");
      }
      if (/\brequire\s*\(|\bimport\s+/.test(jsCode)) {
        issues.push("Code node must be self-contained without require/import statements");
      }
    }
  }

  const validateBooleanIfGate = (node, field) => {
    if (!node) return;
    const conditions = node.parameters?.conditions?.conditions;
    if (!Array.isArray(conditions) || conditions.length !== 1) {
      issues.push(`IF node '${node.name}' must define exactly one boolean condition on $json.${field}`);
      return;
    }
    const [condition] = conditions;
    if (
      typeof condition.leftValue !== "string" ||
      !condition.leftValue.includes(`$json.${field}`)
    ) {
      issues.push(`IF node '${node.name}' must evaluate $json.${field}`);
    }
    if (
      condition.operator?.type !== "boolean" ||
      condition.operator?.operation !== "true" ||
      condition.operator?.singleValue !== true
    ) {
      issues.push(`IF node '${node.name}' must use the boolean true operator`);
    }
  };
  validateBooleanIfGate(authorizedIfNode, "authorized");
  validateBooleanIfGate(validIfNode, "valid");

  if (emailNode) {
    const params = emailNode.parameters ?? {};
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

  const codeNodeRef = `$('${WORKFLOW_NODES.code}').item.json`;
  const respondSpecs = [
    {
      node: respondAcceptedNode,
      statusCode: 200,
      requiredTokens: [
        `${codeNodeRef}.eventId`,
        `${codeNodeRef}.eventType`,
        `${codeNodeRef}.environment`,
        `${codeNodeRef}.notification.channel`,
        "accepted: true",
      ],
      forbiddenTokens: ["$json", "notification.to", "notification.text"],
    },
    {
      node: respondUnauthorizedNode,
      statusCode: 401,
      requiredTokens: [`${codeNodeRef}.error`, "accepted: false"],
      forbiddenTokens: ["$json", "notification.to", "notification.text"],
    },
    {
      node: respondBadRequestNode,
      statusCode: 400,
      requiredTokens: [`${codeNodeRef}.error`, "accepted: false"],
      forbiddenTokens: ["$json", "notification.to", "notification.text"],
    },
  ];
  for (const spec of respondSpecs) {
    if (!spec.node) continue;
    const params = spec.node.parameters ?? {};
    if (params.respondWith !== "json") {
      issues.push(`Respond to Webhook node '${spec.node.name}' must use respondWith='json'`);
    }
    if (Number(params.options?.responseCode) !== spec.statusCode) {
      issues.push(
        `Respond to Webhook node '${spec.node.name}' must return HTTP ${spec.statusCode} via options.responseCode`
      );
    }
    const body = typeof params.responseBody === "string" ? params.responseBody : "";
    for (const token of spec.requiredTokens) {
      if (!body.includes(token)) {
        issues.push(`Respond to Webhook node '${spec.node.name}' responseBody must include ${token}`);
      }
    }
    for (const token of spec.forbiddenTokens) {
      if (body.includes(token)) {
        issues.push(`Respond to Webhook node '${spec.node.name}' responseBody must not include ${token}`);
      }
    }
  }

  if (workflow.nodes.length && EXPECTED_NODE_TYPES.size) {
    const connections = isPlainObject(workflow.connections) ? workflow.connections : {};
    const expectedConnections = {
      [WORKFLOW_NODES.webhook]: [[WORKFLOW_NODES.code]],
      [WORKFLOW_NODES.code]: [[WORKFLOW_NODES.authorizedIf]],
      [WORKFLOW_NODES.authorizedIf]: [
        [WORKFLOW_NODES.validIf],
        [WORKFLOW_NODES.respondUnauthorized],
      ],
      [WORKFLOW_NODES.validIf]: [
        [WORKFLOW_NODES.email],
        [WORKFLOW_NODES.respondBadRequest],
      ],
      [WORKFLOW_NODES.email]: [[WORKFLOW_NODES.respondAccepted]],
    };
    const allowedSources = new Set([...EXPECTED_NODE_TYPES.keys()].filter(
      (name) => ![
        WORKFLOW_NODES.respondAccepted,
        WORKFLOW_NODES.respondUnauthorized,
        WORKFLOW_NODES.respondBadRequest,
      ].includes(name)
    ));

    for (const source of Object.keys(connections)) {
      if (!allowedSources.has(source)) {
        issues.push(`Unexpected or cyclic connection source: ${source}`);
      }
    }

    for (const [sourceName, expectedOutputs] of Object.entries(expectedConnections)) {
      const mainOutput = connections?.[sourceName]?.main;
      if (!Array.isArray(mainOutput) || mainOutput.length !== expectedOutputs.length) {
        issues.push(
          `Node '${sourceName}' must have ${expectedOutputs.length} main output branch(es)`
        );
        continue;
      }
      expectedOutputs.forEach((expectedTargets, outputIndex) => {
        const branch = mainOutput[outputIndex];
        if (
          !Array.isArray(branch) ||
          branch.length !== expectedTargets.length
        ) {
          issues.push(
            `Node '${sourceName}' output ${outputIndex} must contain ${expectedTargets.length} target(s)`
          );
          return;
        }
        expectedTargets.forEach((targetName, targetIndex) => {
          const target = branch[targetIndex];
          if (
            target?.node !== targetName ||
            target?.type !== "main" ||
            target?.index !== 0
          ) {
            issues.push(
              `Connection from '${sourceName}' output ${outputIndex} must target '${targetName}' (main:0)`
            );
          }
        });
      });
    }

    for (const terminalName of [
      WORKFLOW_NODES.respondAccepted,
      WORKFLOW_NODES.respondUnauthorized,
      WORKFLOW_NODES.respondBadRequest,
    ]) {
      if (connections?.[terminalName] !== undefined) {
        issues.push(`Respond to Webhook node '${terminalName}' must be terminal`);
      }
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
    (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/.test(payload.occurredAt) ||
      Number.isNaN(Date.parse(payload.occurredAt)))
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

function buildWebhookEvent(payload, options = {}) {
  const secret = options.secret ?? TEST_WEBHOOK_SECRET;
  const extraHeaders = isPlainObject(options.headers) ? options.headers : {};
  return {
    headers: {
      "content-type": "application/json",
      "x-webhook-secret": secret,
      ...extraHeaders,
    },
    body: payload,
  };
}

export function simulateWebhookEvent(workflow, payload, options = {}) {
  const configuredSecret = options.configuredSecret ?? TEST_WEBHOOK_SECRET;
  const fromEmail = options.fromEmail ?? TEST_FROM_EMAIL;
  return executeCodeNode(workflow, buildWebhookEvent(payload, options), {
    N8N_WEBHOOK_SHARED_SECRET: configuredSecret,
    N8N_NOTIFICATION_FROM_EMAIL: fromEmail,
  });
}

function evaluateN8nExpression(expression, context) {
  if (typeof expression !== "string") return expression;
  const trimmed = expression.trim();
  if (!trimmed.startsWith("={{") || !trimmed.endsWith("}}")) {
    return expression;
  }
  const source = trimmed.slice(3, -2).trim();
  const lookupNode = (name) => {
    if (!context.nodes || !Object.prototype.hasOwnProperty.call(context.nodes, name)) {
      throw new Error(`Unknown n8n node reference in expression: ${name}`);
    }
    return { item: { json: context.nodes[name] } };
  };
  return new Function("$json", "$", `return (${source});`)(context.json ?? {}, lookupNode);
}

function evaluateIfNode(ifNode, inputJson) {
  const config = ifNode?.parameters?.conditions;
  const conditions = Array.isArray(config?.conditions) ? config.conditions : [];
  if (conditions.length === 0) {
    throw new Error(`IF node '${ifNode?.name}' has no conditions`);
  }
  const results = conditions.map((condition) => {
    const left = evaluateN8nExpression(condition.leftValue, { json: inputJson });
    const right = evaluateN8nExpression(condition.rightValue, { json: inputJson });
    const operator = condition.operator ?? {};
    if (operator.type === "boolean") {
      if (operator.operation === "true") return Boolean(left) === true;
      if (operator.operation === "false") return Boolean(left) === false;
    }
    if (operator.type === "number" && operator.operation === "equals") {
      return Number(left) === Number(right);
    }
    if (operator.type === "string" && operator.operation === "equals") {
      return String(left) === String(right);
    }
    throw new Error(
      `Unsupported IF operator in node '${ifNode?.name}': ${JSON.stringify(operator)}`
    );
  });
  return config.combinator === "or" ? results.some(Boolean) : results.every(Boolean);
}

export function simulateWebhookRequest(workflow, payload, options = {}) {
  const nodesByName = new Map((workflow?.nodes ?? []).map((node) => [node.name, node]));
  const connections = workflow?.connections ?? {};
  const followSingleOutput = (sourceName) => {
    const branch = connections?.[sourceName]?.main?.[0];
    if (!Array.isArray(branch) || branch.length !== 1) {
      throw new Error(`Node '${sourceName}' must have exactly one main output`);
    }
    return branch[0].node;
  };
  const followBranch = (sourceName, outputIndex) => {
    const branch = connections?.[sourceName]?.main?.[outputIndex];
    if (!Array.isArray(branch) || branch.length !== 1) {
      throw new Error(
        `Node '${sourceName}' must have exactly one main output at index ${outputIndex}`
      );
    }
    return branch[0].node;
  };

  const firstNode = followSingleOutput(WORKFLOW_NODES.webhook);
  if (firstNode !== WORKFLOW_NODES.code) {
    throw new Error(`Webhook must route to '${WORKFLOW_NODES.code}', found '${firstNode}'`);
  }
  const codeResult = simulateWebhookEvent(workflow, payload, options);
  const nodeOutputs = { [WORKFLOW_NODES.code]: codeResult };
  let currentName = firstNode;

  for (let step = 0; step < 12; step += 1) {
    const node = nodesByName.get(currentName);
    if (!node) {
      throw new Error(`Unknown node in workflow path: ${currentName}`);
    }
    if (node.type === NODE_TYPES.code) {
      currentName = followSingleOutput(node.name);
      continue;
    }
    if (node.type === NODE_TYPES.email) {
      const input = nodeOutputs[WORKFLOW_NODES.code];
      if (!isPlainObject(input?.notification) || input.notification.channel !== "email") {
        throw new Error("Email node received an item without an email notification payload");
      }
      currentName = followSingleOutput(node.name);
      continue;
    }
    if (node.type === NODE_TYPES.if) {
      const passed = evaluateIfNode(node, nodeOutputs[WORKFLOW_NODES.code]);
      currentName = followBranch(node.name, passed ? 0 : 1);
      continue;
    }
    if (node.type === NODE_TYPES.respond) {
      const responseCodeRaw = node.parameters?.options?.responseCode ?? 200;
      const statusCode = Number(
        evaluateN8nExpression(String(responseCodeRaw), {
          json: {},
          nodes: nodeOutputs,
        })
      );
      if (!Number.isInteger(statusCode)) {
        throw new Error(`Respond node '${node.name}' has invalid responseCode: ${responseCodeRaw}`);
      }
      const body = evaluateN8nExpression(node.parameters?.responseBody, {
        // emailSend replaces $json with the SMTP result; accepted responses must use node references.
        json: node.name === WORKFLOW_NODES.respondAccepted ? {} : codeResult,
        nodes: nodeOutputs,
      });
      return {
        statusCode,
        body,
        emailSent: node.name === WORKFLOW_NODES.respondAccepted,
        codeResult,
      };
    }
    throw new Error(`Unsupported node in simulated path: ${node.name} (${node.type})`);
  }
  throw new Error("Workflow simulation exceeded maximum steps (possible cycle)");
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
      "Valid 8-node workflow: Webhook -> Code -> IF authorized (401) -> IF valid (400) -> Send Email -> Respond 200"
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

      const request = simulateWebhookRequest(workflow, payload);
      const output = request.codeResult;
      const assertions = [
        request.statusCode === 200,
        request.emailSent === true,
        request.body?.accepted === true,
        request.body?.eventId === payload.eventId,
        request.body?.eventType === payload.eventType,
        request.body?.environment === payload.environment,
        request.body?.channel === "email",
        output.authorized === true,
        output.valid === true,
        output.eventId === payload.eventId,
        output.eventType === payload.eventType,
        output.environment === payload.environment,
        output.visitId === payload.visitId,
        output.propertyId === payload.propertyId,
        output.notification?.channel === "email",
        output.notification?.to === payload.recipient,
        !JSON.stringify(request.body).includes(payload.recipient),
        !("to" in (request.body ?? {})) && !("text" in (request.body ?? {})),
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
          `Simulated ${fixture.environment} ${fixture.eventType} webhook returned HTTP 200 and produced notification for ${payload.recipient}`
        );
      }
    } catch (error) {
      fail(checkId, error.message);
    }
  }

  const qaVisit = fixturePayloads.get("qa-visit-confirmed.json");
  const qaPayment = fixturePayloads.get("qa-payment-confirmed.json");

  const runRejected = (id, fn, expectedStatus, expectedPattern, detail) => {
    try {
      const result = fn();
      if (result.statusCode !== expectedStatus) {
        fail(
          id,
          `Expected HTTP ${expectedStatus}, got HTTP ${result.statusCode} (${JSON.stringify(result.body)})`
        );
        return;
      }
      if (result.emailSent) {
        fail(id, "Rejected request must not send an email");
        return;
      }
      if (result.body?.accepted !== false) {
        fail(id, `Expected accepted=false, got ${JSON.stringify(result.body)}`);
        return;
      }
      const errorMessage = typeof result.body?.error === "string" ? result.body.error : "";
      if (!expectedPattern.test(errorMessage)) {
        fail(id, `Expected error matching ${expectedPattern}, got: ${JSON.stringify(result.body)}`);
        return;
      }
      pass(id, detail);
    } catch (error) {
      fail(id, `Expected HTTP ${expectedStatus} response, but simulation threw: ${error.message}`);
    }
  };

  if (qaVisit) {
    runRejected(
      "security-unauthorized-secret",
      () => simulateWebhookRequest(workflow, qaVisit, { secret: "wrong-secret" }),
      401,
      /Unauthorized webhook/,
      "Webhook rejects invalid x-webhook-secret with HTTP 401 JSON"
    );
    runRejected(
      "security-missing-secret",
      () => simulateWebhookRequest(workflow, qaVisit, { headers: { "x-webhook-secret": "" } }),
      401,
      /Unauthorized webhook/,
      "Webhook rejects missing x-webhook-secret with HTTP 401 JSON"
    );
    runRejected(
      "validation-unsupported-event",
      () => simulateWebhookRequest(workflow, { ...qaVisit, eventType: "visit.cancelled" }),
      400,
      /Unsupported eventType/,
      "Workflow rejects unsupported eventType values with HTTP 400 JSON"
    );
    runRejected(
      "validation-missing-required-fields",
      () => simulateWebhookRequest(workflow, { ...qaVisit, eventId: "" }),
      400,
      /Missing required fields/,
      "Workflow rejects payloads missing required fields with HTTP 400 JSON"
    );
    runRejected(
      "validation-invalid-email",
      () => simulateWebhookRequest(workflow, { ...qaVisit, recipient: "not-an-email" }),
      400,
      /Invalid recipient email/,
      "Workflow rejects malformed recipient emails with HTTP 400 JSON"
    );
    runRejected(
      "validation-unsupported-environment",
      () => simulateWebhookRequest(workflow, { ...qaVisit, environment: "staging" }),
      400,
      /Unsupported environment/,
      "Workflow rejects unknown environments with HTTP 400 JSON"
    );
    runRejected(
      "validation-invalid-timestamp",
      () => simulateWebhookRequest(workflow, { ...qaVisit, occurredAt: "30-12-2026" }),
      400,
      /Invalid occurredAt timestamp/,
      "Workflow rejects non-RFC3339 occurredAt values with HTTP 400 JSON"
    );
    runRejected(
      "validation-crlf-fields",
      () =>
        simulateWebhookRequest(workflow, {
          ...qaVisit,
          visitId: "visit-1\r\nBcc: attacker@example.com",
        }),
      400,
      /must not contain CR\/LF/,
      "Workflow rejects CR/LF characters in header-bound event fields with HTTP 400 JSON"
    );
  }

  if (qaPayment) {
    runRejected(
      "validation-payment-requires-amount",
      () => simulateWebhookRequest(workflow, { ...qaPayment, amount: undefined, currency: undefined }),
      400,
      /numeric non-negative amount/,
      "payment.confirmed without amount/currency returns HTTP 400 JSON"
    );

    const invalidAmounts = [null, "", "   ", false, true, "100", -1, Number.NaN, Number.POSITIVE_INFINITY];
    const acceptedInvalidAmounts = invalidAmounts.filter((amount) => {
      try {
        const result = simulateWebhookRequest(workflow, { ...qaPayment, amount });
        return result.statusCode === 200 || result.emailSent;
      } catch {
        return true;
      }
    });
    if (acceptedInvalidAmounts.length > 0) {
      fail(
        "validation-payment-amount-strict",
        `payment.confirmed accepted non-numeric/invalid amounts: ${JSON.stringify(acceptedInvalidAmounts)}`
      );
    } else {
      pass(
        "validation-payment-amount-strict",
        "payment.confirmed strictly requires a finite numeric amount >= 0 without coercion"
      );
    }

    runRejected(
      "validation-payment-currency",
      () => simulateWebhookRequest(workflow, { ...qaPayment, currency: "usd" }),
      400,
      /3-letter uppercase ISO currency code/,
      "payment.confirmed rejects non-3-letter-uppercase currency codes with HTTP 400 JSON"
    );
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
