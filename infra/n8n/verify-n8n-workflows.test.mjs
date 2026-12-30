import test from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import {
  EVENT_FIXTURES,
  NODE_TYPES,
  WORKFLOW_RELATIVE_PATH,
  executeCodeNode,
  formatContractReport,
  loadFixturePayload,
  readJson,
  simulateWebhookEvent,
  validateEventPayload,
  validateWorkflowStructure,
  verifyWorkflowContract,
} from "./verify-n8n-workflows.mjs";

const repoRoot = process.cwd();
const workflow = readJson(path.join(repoRoot, WORKFLOW_RELATIVE_PATH));

function clone(value) {
  return JSON.parse(JSON.stringify(value));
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
  assert.ok(ids.includes("compose-wiring"));
});

test("workflow structure requires all four nodes and the webhook -> code -> email -> respond chain", () => {
  assert.deepEqual(validateWorkflowStructure(workflow), []);

  const activeWorkflow = clone(workflow);
  activeWorkflow.active = true;
  assert.ok(validateWorkflowStructure(activeWorkflow).some((issue) => issue.includes("active=false")));

  const missingEmail = clone(workflow);
  missingEmail.nodes = missingEmail.nodes.filter((node) => node.type !== NODE_TYPES.email);
  assert.ok(validateWorkflowStructure(missingEmail).some((issue) => issue.includes("emailSend")));

  const brokenConnection = clone(workflow);
  const codeNode = workflow.nodes.find((node) => node.type === NODE_TYPES.code);
  brokenConnection.connections[codeNode.name].main[0][0].node = "NonExistentNode";
  assert.ok(
    validateWorkflowStructure(brokenConnection).some((issue) => issue.includes("must target"))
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

    const result = simulateWebhookEvent(workflow, payload);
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

test("code node accepts direct event body and rejects invalid requests", () => {
  const directPayload = loadFixturePayload(repoRoot, "prod-visit-confirmed.json");
  const directResult = executeCodeNode(
    workflow,
    { headers: { "X-Webhook-Secret": "direct-secret" }, ...directPayload },
    { N8N_WEBHOOK_SHARED_SECRET: "direct-secret" }
  );
  assert.equal(directResult.environment, "prod");
  assert.match(directResult.notification.subject, /^\[ESPACIO\]/);

  assert.throws(
    () =>
      simulateWebhookEvent(workflow, directPayload, {
        configuredSecret: "server-secret",
        secret: "wrong-secret",
      }),
    /Unauthorized webhook/
  );
  assert.throws(
    () => simulateWebhookEvent(workflow, { ...directPayload, recipient: "bad-email" }),
    /Invalid recipient email/
  );
  assert.throws(
    () => simulateWebhookEvent(workflow, { ...directPayload, eventType: "visit.cancelled" }),
    /Unsupported eventType/
  );
  const payment = loadFixturePayload(repoRoot, "qa-payment-confirmed.json");
  assert.throws(
    () => simulateWebhookEvent(workflow, { ...payment, amount: undefined }),
    /numeric non-negative amount/
  );
  assert.throws(
    () => simulateWebhookEvent(workflow, { ...payment, currency: "US" }),
    /3-letter ISO currency/
  );
});

test("formatContractReport prints PASS summary", () => {
  const report = verifyWorkflowContract(repoRoot);
  const formatted = formatContractReport(report);
  assert.equal(formatted.failed, 0);
  assert.match(formatted.text, /n8n workflow contract: PASS/);
});
