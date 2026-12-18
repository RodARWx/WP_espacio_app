# ESPACIO OpenAPI 3.0.3 Contract (`GPWP-77` / `BE-15`)

- **Spec File:** `packages/contracts/openapi/espacio-openapi-v2.yaml`
- **Confluence Page:** `9109505` (*05. Backend API Specification (OpenAPI / Swagger)*)

## Coverage
- Catalog & Spatial Sheets (`GET/POST /api/v1/properties`, `GET /api/v1/properties/{propertyId}`, `GET /api/v1/public/listings/{codeId}`, `POST /api/v1/properties/{propertyId}/close`)
- `INV-01` Publication (`POST /api/v1/properties/{propertyId}/publish`)
- `INV-02` Space-Fit Evaluator (`POST /api/v1/properties/{propertyId}/space-fit`)
- `INV-03` 10-Minute Atomic Redis Lock (`lockTtlMinutes: 10`, `POST /api/v1/time-slots/{timeSlotId}/visit-requests`) & Bilateral QR Check-In
- Stripe Checkout (`POST /api/v1/payments/checkout`), HMAC Webhook (`POST /api/v1/webhooks/stripe`), 100% Refund (`POST /api/v1/payments/{paymentTransactionId}/refund`), and PDF Invoice (`GET /api/v1/invoices/{invoiceId}/pdf`)

## Validate
```bash
npx --yes @apidevtools/swagger-cli validate packages/contracts/openapi/espacio-openapi-v2.yaml
```
