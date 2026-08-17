# Billing E2E — environment setup

Playwright billing specs require the **full stack** described in `tasks/013-feat-checkout-hospedado-asaas/techspec.md`.

## Prerequisites

1. **Postgres + Redis** running with credentials from `backend/.env.local`.
2. **Backend** on port `3002`:
   ```bash
   cd backend
   # Recommended for E2E:
   # THROTTLE_DISABLED=true
   # E2E_MOCK_GOOGLE=true
   npm run start:dev
   ```
3. **Admin** on port `3000`:
   ```bash
   cd admin
   # E2E_MOCK_GOOGLE=true in .env.local
   npm run dev
   ```
4. **Asaas**: sandbox API key in **backend** `.env.local` only (admin no longer holds Asaas credentials).
5. **Hosts file** (owner journeys): `127.0.0.1 bauru.guia.local` (or set `E2E_OWNER_HOST`).
6. Seed super admin: `npm --prefix backend run db:seed`

## Run

```bash
npm --prefix admin run test:e2e -- e2e/billing
```

Specs auto-skip when health checks fail (`/api/health/live` on admin + backend).

## Scenarios

`billing-scenarios.spec.ts` implements the **12 cenários** da techspec 013 (checkout hospedado). Cenários que dependem de ordenação de webhook (4–5) usam helpers em `billing-helpers.ts`; a convergência completa de `PAYMENT_CONFIRMED` antes do fulfillment é coberta em `backend/test/asaas-webhook.e2e-spec.ts`.

`billing-accessibility.spec.ts` inclui axe nas telas de retorno (`checkout-return-view`) com verificação de `aria-live="polite"` no estado processando.

`franchisee-commissions-states.spec.ts` cobre os três estados da aba Comissões do franqueado (loading, erro, vazio) conforme RF5.1 da feature 015.

## Env vars

| Variable | Purpose |
|---|---|
| `E2E_BASE_URL` | Admin origin (default `http://localhost:3000`) |
| `E2E_BACKEND_ORIGIN` | Backend origin without `/api` (default `http://localhost:3002`) |
| `ASAAS_WEBHOOK_TOKEN` | Webhook auth header — required for scenarios 2–10 |
| `E2E_OWNER_HOST` | Owner hostname (default `bauru.guia.local`) |
| `E2E_SKIP_ASAAS` | Skip sandbox redirect test when `true` |

Backend `.env.local` for checkout return URLs in dev:

```env
APP_PUBLIC_BASE_DOMAIN=guia.local:3000
```

This produces reachable callbacks such as `http://bauru.guia.local:3000/assinaturas/checkout/sucesso?session=...` when the city `hostname` uses `*.guia.local`.

## HTTPS tunnel (manual QA)

Ver seção **Checkout hospedado Asaas** no `README.md` da raiz do monorepo.
