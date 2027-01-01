# Site24x7 Uptime Monitoring & Alerting (GPWP-185)

- **Jira Ticket:** [GPWP-185](https://sistemas-uce.atlassian.net/browse/GPWP-185)
- **Requirement:** Req #16 — Sentry.io + Site24x7 Monitoring & Alerting
- **Catalog:** [`infra/observability/site24x7-monitors.json`](../../infra/observability/site24x7-monitors.json)
- **Validator:** [`infra/observability/site24x7-wiring.mjs`](../../infra/observability/site24x7-wiring.mjs)

## Monitors Defined

| ID | Environment | Default URL | Check |
|---|---|---|---|
| `prod-shell` | PROD | `https://espacio.app` | HTTP GET → 200 |
| `prod-api-health` | PROD | `https://api.espacio.app/actuator/health` | HTTP 200 + keyword `"status":"UP"` |
| `prod-api-public-catalog` | PROD | `https://api.espacio.app/api/v1/public/properties` | HTTP GET → 200 |
| `prod-keycloak-oidc` | PROD | `https://auth.espacio.app/realms/espacio/.well-known/openid-configuration` | HTTP GET → 200 |
| `qa-shell` | QA | `https://qa.espacio.app` | HTTP GET → 200 |
| `qa-api-health` | QA | `https://api.qa.espacio.app/actuator/health` | HTTP 200 + keyword `"status":"UP"` |

All monitors default to 5-minute checks, 30-second timeout, and HTTPS for PROD/QA public domains. Override any endpoint via the env var in its `urlTemplate` before activation (for example `PROD_AUTH_DISCOVERY_URL` if the PROD Keycloak realm differs).

## Offline Verification

```bash
node infra/observability/site24x7-wiring.mjs --verify
node --test infra/observability/site24x7-wiring.test.mjs
node infra/observability/site24x7-wiring.mjs --print-payloads
```

## External Activation Steps (authorized Site24x7 operator)

Actual monitor creation requires an authorized Site24x7 account and credentials; no credentials are stored in this repository and no live changes were made from code.

1. Sign in to the Site24x7 account/data center used by the project (US/EU/IN/AU/CA).
2. Create a notification profile for DevOps/on-call and an escalation policy for availability alerts.
3. Run the validator and print the resolved payloads:
   ```bash
   PROD_SHELL_URL="https://espacio.app" \
   PROD_API_HEALTH_URL="https://api.espacio.app/actuator/health" \
   node infra/observability/site24x7-wiring.mjs --print-payloads
   ```
4. Create each URL monitor in Site24x7 (UI or API) with the resolved URL, 5-minute frequency, 30-second timeout, expected status code, and keyword where defined.
5. Associate the monitors with the on-call notification profile and alert threshold (e.g., 2 consecutive failures) and send a test alert to confirm delivery.
6. Record the created monitor IDs and screenshot evidence in the Jira ticket manually.

## Pending External Items

- Real Site24x7 account credentials, notification profile, and on-call recipients.
- Confirmed public PROD/QA URLs after Cloudflare/DNS provisioning (`GPWP-184`).
- Live alert delivery test and evidence capture.
