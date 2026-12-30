import test from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import {
  EVENT_FIXTURES,
  NODE_TYPES,
  WORKFLOW_NODES,
  WORKFLOW_RELATIVE_PATH,
  executeCodeNode,
  formatContractReport,
  loadFixturePayload,
  readJson,
  simulateWebhookEvent,
  simulateWebhookRequest,
  validateEventPayload,
  validateWorkflowStructure,
  verifyWorkflowContract,
} from "./verify-n8n-workflows.mjs";

const repoRoot = process.cwd();
const workflow = readJson(path.join(repoRoot, WORKFLOW_RELATIVE_PATH));

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function findNode(targetWorkflow, name) {
  return targetWorkflow.nodes.find((node) => node.name === name);
}

test("repository n8n workflow contract passes all checks", () => {
  const report = verifyWorkflowContract(repoRoot);
  assert.equal(report.status, "PASS");
  for (const check of report.checks) {
    assert.equal(check.status, "PASS", `${check.id} failed: ${check.detail}`);
  }
  const ids = report.checks.map((check) => check.id);
  assert.ok(ids.includes("fixture-qa-visit-confirmed"));
  assert.ok(ids.includes("fixture-qa-payment-confirmed"));
  assert.ok(ids.includes("fixture-prod-visit-confirmed"));
  assert.ok(ids.includes("fixture-prod-payment-confirmed"));
  assert.ok(ids.includes("security-unauthorized-secret"));
  assert.ok(ids.includes("validation-payment-amount-strict"));
  assert.ok(ids.includes("compose-wiring"));
});

test("workflow structure enforces the 401/400/200 branches and node-reference response", () => {
  assert.deepEqual(validateWorkflowStructure(workflow), []);

  const activeWorkflow = clone(workflow);
  activeWorkflow.active = true;
  assert.ok(validateWorkflowStructure(activeWorkflow).some((issue) => issue.includes("active=false")));

  const missingEmail = clone(workflow);
  missingEmail.nodes = missingEmail.nodes.filter((node) => node.type !== NODE_TYPES.email);
  assert.ok(validateWorkflowStructure(missingEmail).some((issue) => issue.includes("emailSend")));

  const brokenConnection = clone(workflow);
  brokenConnection.connections[WORKFLOW_NODES.code].main[0][0].node = "NonExistentNode";
  assert.ok(
    validateWorkflowStructure(brokenConnection).some((issue) => issue.includes("must target"))
  );

  const acceptedReadsJson = clone(workflow);
  findNode(acceptedReadsJson, WORKFLOW_NODES.respondAccepted).parameters.responseBody =
    "={{ { accepted: true, eventId: $json.eventId } }}";
  assert.ok(
    validateWorkflowStructure(acceptedReadsJson).some((issue) => issue.includes("must not include $json"))
  );

  const wrongUnauthorizedCode = clone(workflow);
  findNode(wrongUnauthorizedCode, WORKFLOW_NODES.respondUnauthorized).parameters.options.responseCode = 500;
  assert.ok(
    validateWorkflowStructure(wrongUnauthorizedCode).some((issue) =>
      issue.includes("Respond Unauthorized")
    )
  );

  const wrongBadRequestBranch = clone(workflow);
  wrongBadRequestBranch.connections[WORKFLOW_NODES.validIf].main[1][0].node =
    WORKFLOW_NODES.respondAccepted;
  assert.ok(
    validateWorkflowStructure(wrongBadRequestBranch).some((issue) => issue.includes("must target"))
  );
});

test("workflow structure rejects embedded credentials or secret patterns", () => {
  const withCredentials = clone(workflow);
  withCredentials.nodes[2].credentials = { smtp: { id: "fake-id", name: "SMTP" } };
  assert.ok(
    validateWorkflowStructure(withCredentials).some((issue) => issue.includes("Embedded credentials"))
  );

  const withSecret = clone(workflow);
  withSecret.nodes[2].parameters.options = { token: "ghp_" + "a".repeat(36) };
  assert.ok(
    validateWorkflowStructure(withSecret).some((issue) => issue.includes("forbidden secret pattern"))
  );
});

test("QA and PROD visit/payment fixtures are valid and produce expected notifications", () => {
  for (const fixture of EVENT_FIXTURES) {
    const payload = loadFixturePayload(repoRoot, fixture.file);
    assert.deepEqual(validateEventPayload(payload), []);
    assert.equal(payload.environment, fixture.environment);
    assert.equal(payload.eventType, fixture.eventType);

    const request = simulateWebhookRequest(workflow, payload);
    assert.equal(request.statusCode, 200);
    assert.equal(request.emailSent, true);
    assert.equal(request.body.accepted, true);
    assert.equal(request.body.eventId, payload.eventId);
    assert.equal(request.body.eventType, payload.eventType);
    assert.equal(request.body.environment, fixture.environment);
    assert.equal(request.body.channel, "email");
    assert.doesNotMatch(JSON.stringify(request.body), new RegExp(payload.recipient.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));

    const result = request.codeResult;
    assert.equal(result.eventId, payload.eventId);
    assert.equal(result.eventType, payload.eventType);
    assert.equal(result.environment, fixture.environment);
    assert.equal(result.notification.channel, "email");
    assert.equal(result.notification.to, payload.recipient);
    assert.match(result.notification.text, new RegExp(`Evento: ${fixture.eventType.replace(".", "\\.")}`));
    if (fixture.eventType === "payment.confirmed") {
      assert.match(result.notification.subject, /Pago confirmado/);
      assert.match(
        result.notification.text,
        new RegExp(`Monto: ${Number(payload.amount).toFixed(2)} ${payload.currency}`)
      );
    } else {
      assert.match(result.notification.subject, /Visita confirmada/);
      assert.doesNotMatch(result.notification.text, /Monto:/);
    }
  }
});

test("code node accepts direct event body and returns structured errors instead of throwing", () => {
  const directPayload = loadFixturePayload(repoRoot, "prod-visit-confirmed.json");
  const directResult = executeCodeNode(
    workflow,
    { headers: { "X-Webhook-Secret": "direct-secret" }, ...directPayload },
    { N8N_WEBHOOK_SHARED_SECRET: "direct-secret" }
  );
  assert.equal(directResult.authorized, true);
  assert.equal(directResult.valid, true);
  assert.equal(directResult.statusCode, 200);
  assert.equal(directResult.environment, "prod");
  assert.match(directResult.notification.subject, /^\[ESPACIO\]/);

  const unauthorized = simulateWebhookRequest(workflow, directPayload, {
    configuredSecret: "server-secret",
    secret: "wrong-secret",
  });
  assert.equal(unauthorized.statusCode, 401);
  assert.equal(unauthorized.emailSent, false);
  assert.match(unauthorized.body.error, /Unauthorized webhook/);

  const invalidEmail = simulateWebhookRequest(workflow, { ...directPayload, recipient: "bad-email" });
  assert.equal(invalidEmail.statusCode, 400);
  assert.equal(invalidEmail.emailSent, false);
  assert.match(invalidEmail.body.error, /Invalid recipient email/);

  const unsupportedEvent = simulateWebhookRequest(workflow, {
    ...directPayload,
    eventType: "visit.cancelled",
  });
  assert.equal(unsupportedEvent.statusCode, 400);
  assert.equal(unsupportedEvent.emailSent, false);
  assert.match(unsupportedEvent.body.error, /Unsupported eventType/);

  const payment = loadFixturePayload(repoRoot, "qa-payment-confirmed.json");
  for (const amount of [undefined, null, "", "   ", false, true, "100", -1, Number.NaN, Number.POSITIVE_INFINITY]) {
    const result = simulateWebhookRequest(workflow, { ...payment, amount });
    assert.equal(result.statusCode, 400, `amount=${JSON.stringify(amount)} should be rejected`);
    assert.equal(result.emailSent, false);
    assert.match(result.body.error, /numeric non-negative amount/);
  }

  const badCurrency = simulateWebhookRequest(workflow, { ...payment, currency: "US" });
  assert.equal(badCurrency.statusCode, 400);
  assert.equal(badCurrency.emailSent, false);
  assert.match(badCurrency.body.error, /3-letter uppercase ISO currency code/);
});

test("formatContractReport prints PASS summary", () => {
  const report = verifyWorkflowContract(repoRoot);
  const formatted = formatContractReport(report);
  assert.equal(formatted.failed, 0);
  assert.match(formatted.text, /n8n workflow contract: PASS/);
});
