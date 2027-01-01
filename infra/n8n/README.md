# n8n Workflow Automation

- **Owner Role:** DevOps / SRE & Backend
- **Tech Stack:** n8n Self-Hosted (`n8nio/n8n:2.50.21`) + Webhook + SMTP email notifications
- **Workspace Dependencies:** `packages/contracts/events`
- **Related Jira Tickets:** `GPWP-187` (`[S5-OPS-04] Configure Minimal n8n Webhook Workflow for Visit/Payment Notifications`), `GPWP-29`, `GPWP-38`

## Responsibility
Config-as-code workflow exports and verification for ESPACIO operational notifications. The minimal `GPWP-187` workflow receives a normalized backend/Stripe webhook event and sends a visit or payment confirmation email notification.

## Deliverables

| Path | Purpose |
|---|---|
| `infra/n8n/workflows/espacio-visit-payment-notifications.json` | Importable n8n workflow JSON (inactive by default) with Webhook → Code validation → IF 401/400 branches, Send Email and Respond 200 |
| `infra/n8n/fixtures/*.json` | QA and PROD sample webhook payloads for `visit.confirmed` and `payment.confirmed` |
| `infra/n8n/verify-n8n-workflows.mjs` | Offline contract verifier/simulator; validates workflow structure, event schema, secret hygiene, fixtures, negative cases, and compose wiring |
| `infra/n8n/verify-n8n-workflows.test.mjs` | Node test suite for the verifier and code node behavior |
| `packages/contracts/events/n8n-visit-payment-notification.schema.json` | SDD JSON Schema contract for the normalized webhook event |
| `infra/docker/docker-compose.local.yml` | Local n8n service with healthcheck, env wiring, and read-only workflow mount |
| `infra/aws/docker-compose.qa.yml`, `infra/aws/docker-compose.prod.yml` | Optional `n8n` profile service (not started by default) bound to `127.0.0.1:5678` with persistent volume and workflow mount |

## Workflow behavior

```text
Backend outbox / Stripe relay
        │  POST /webhook/espacio-visit-payment
        │  x-webhook-secret: <N8N_WEBHOOK_SHARED_SECRET>
        ▼
Webhook (POST, responseNode)
        ▼
Code: Validate Event and Build Notification
  ├─ validates x-webhook-secret (constant-time) and returns structured result (never throws)
  ├─ accepts eventType: visit.confirmed | payment.confirmed
  ├─ validates eventId, visitId, propertyId, recipient, environment, occurredAt
  ├─ requires a finite numeric amount >= 0 (no coercion) + uppercase 3-letter currency for payment.confirmed
  └─ builds notification.to / subject / text
        ▼
IF Is Authorized? ── false ──▶ Respond Unauthorized: 401 JSON { accepted: false, error }
        │ true
        ▼
IF Is Valid Payload? ── false ──▶ Respond Bad Request: 400 JSON { accepted: false, error }
        │ true
        ▼
Send Notification Email (SMTP credential bound in n8n UI)
        ▼
Respond Accepted: 200 JSON { accepted, eventId, eventType, environment, channel }
  └─ reads the Code node item via $('Validate Event and Build Notification').item.json
     because emailSend replaces $json with the SMTP response
```

**Idempotency/deduplication:** this workflow does not persist or deduplicate `eventId`; retry/deduplication responsibility stays with the backend outbox/webhook adapter (`GPWP-182`).

### Webhook endpoint

- **Path:** `POST /webhook/espacio-visit-payment`
- **Local URL:** `http://localhost:5678/webhook/espacio-visit-payment`
- **QA/PROD internal compose URL:** `http://n8n:5678/webhook/espacio-visit-payment`
- **QA/PROD on-host URL (optional profile):** `http://127.0.0.1:5678/webhook/espacio-visit-payment`
- **Required header:** `x-webhook-secret: <N8N_WEBHOOK_SHARED_SECRET>`
- **Content-Type:** `application/json`

Example payload (`visit.confirmed`):

```json
{
  "eventId": "evt_qa_visit_20261230_0001",
  "eventType": "visit.confirmed",
  "visitId": "11111111-1111-4111-8111-111111111111",
  "propertyId": "22222222-2222-4222-8222-222222222222",
  "recipient": "visitante.qa@example.com",
  "environment": "qa",
  "occurredAt": "2026-12-30T15:00:00Z"
}
```

For `payment.confirmed`, also send `amount` (non-negative number) and `currency` (3-letter ISO code, e.g. `USD`). See `packages/contracts/events/n8n-visit-payment-notification.schema.json` and the QA/PROD fixtures.

> **Stripe/backend note:** The backend `POST /api/v1/webhooks/stripe` and Stripe signature verification belong to `GPWP-182` (`Stripe Test Mode Checkout, Webhook, and Refund Flow`). The backend/webhook adapter must verify Stripe signatures and forward a normalized event to n8n. This workflow does not replace Stripe HMAC verification.

## Environment variables

| Variable | Purpose |
|---|---|
| `N8N_ENCRYPTION_KEY` | n8n credential encryption key (required for persistent credentials in volumes) |
| `N8N_WEBHOOK_SHARED_SECRET` | Shared secret checked by the Code node against `x-webhook-secret` on every request |
| `N8N_NOTIFICATION_FROM_EMAIL` | Sender address used by the Send Email node |
| `N8N_HOST`, `N8N_PROTOCOL`, `N8N_WEBHOOK_URL` | Public URL construction for webhook registration |
| `N8N_SECURE_COOKIE` | `false` for local HTTP; set `true` when served behind HTTPS |

`N8N_BLOCK_ENV_ACCESS_IN_NODE` is explicitly set to `false` because the workflow reads `$env.N8N_WEBHOOK_SHARED_SECRET` and `$env.N8N_NOTIFICATION_FROM_EMAIL`. Workflow JSON intentionally contains **no credentials objects and no hardcoded secrets**; the SMTP credential is bound after import in the n8n UI.

## Import and activation

### Local

1. Copy `infra/docker/.env.example` to `infra/docker/.env` and replace `change_me_*` placeholders (`N8N_ENCRYPTION_KEY`, `N8N_WEBHOOK_SHARED_SECRET`, `N8N_NOTIFICATION_FROM_EMAIL`, etc.).
2. Start the stack:
   ```bash
   docker compose --env-file infra/docker/.env -f infra/docker/docker-compose.local.yml up -d
   ```
3. Import the workflow:
   ```bash
   docker compose --env-file infra/docker/.env -f infra/docker/docker-compose.local.yml exec n8n \
     n8n import:workflow --input=/workflows/espacio-visit-payment-notifications.json
   ```
4. Open `http://localhost:5678`:
   - Create/bind an **SMTP credential** to the `Send Notification Email` node.
   - Activate the workflow (toggle **Active**).
5. Trigger a smoke request (after activation):
   ```bash
   curl -sS -X POST "http://localhost:5678/webhook/espacio-visit-payment" \
     -H "Content-Type: application/json" \
     -H "x-webhook-secret: ${N8N_WEBHOOK_SHARED_SECRET}" \
     --data @infra/n8n/fixtures/qa-visit-confirmed.json
   ```

### QA / PROD (optional profile)

The QA/PROD n8n service is guarded by `profiles: ["n8n"]` so existing deployments do not start it unexpectedly (protects EC2 memory and requires approved credentials). Before enabling it on `/opt/espacio/.env`, set `N8N_ENCRYPTION_KEY`, `N8N_WEBHOOK_SHARED_SECRET`, `N8N_NOTIFICATION_FROM_EMAIL`, and optionally `N8N_WEBHOOK_URL`/`N8N_SECURE_COOKIE`.

```bash
# QA (use infra/aws/docker-compose.prod.yml on PROD with same flags)
docker compose --env-file /opt/espacio/.env -f infra/aws/docker-compose.qa.yml \
  --profile n8n up -d n8n

docker compose --env-file /opt/espacio/.env -f infra/aws/docker-compose.qa.yml \
  --profile n8n exec n8n \
  n8n import:workflow --input=/workflows/espacio-visit-payment-notifications.json
```

Then, through an SSH tunnel to `127.0.0.1:5678`, bind the SMTP credential in the n8n UI and activate the workflow. The service binds only to `127.0.0.1:5678`; exposing n8n through ALB/Cloudflare/HTTPS is an infrastructure change that requires explicit authorization. Backend containers on the compose network can reach `http://n8n:5678/webhook/espacio-visit-payment` internally.

## Verification

Run the offline contract verifier (validates workflow structure/branches, schema, QA/PROD fixture simulations, HTTP 401/400 responses, strict payment amount validation, secret hygiene, and compose wiring):

```bash
node infra/n8n/verify-n8n-workflows.mjs --verify
node --test infra/n8n/*.test.mjs
```

Validate compose manifests without starting containers:

```bash
docker compose --env-file infra/docker/.env.example -f infra/docker/docker-compose.local.yml config -q
docker compose --env-file infra/docker/.env.example -f infra/aws/docker-compose.qa.yml config -q
docker compose --env-file infra/docker/.env.example -f infra/aws/docker-compose.prod.yml config -q
```

### What is verified vs. pending

- **Verified in repo/CI:** workflow JSON structure and 8-node branch graph, HTTP 401/400/200 routing simulation, event validation for QA/PROD `visit.confirmed` and `payment.confirmed` fixtures, strict numeric `amount` validation without coercion, shared-secret enforcement, node-reference response body after `emailSend`, no embedded credentials, compose wiring, local/QA/PROD compose syntax.
- **Pending external activation:** importing and activating the workflow in a live n8n instance, binding a real SMTP credential/account, setting real secrets in QA/PROD `/opt/espacio/.env`, and receiving a live backend/Stripe webhook event (depends on `GPWP-182` and real credentials). No live n8n/SMTP smoke test was executed in the build environment because the Docker daemon is unavailable and no real credentials were provided.
