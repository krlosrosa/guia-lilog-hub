# Guia Comercial — monorepo

Monorepo full-stack com três packages (sem npm workspaces).

| Package | Stack | Dev port |
|---------|--------|----------|
| `backend/` | NestJS 11 + Drizzle | 3002 (`nest start --watch`) |
| `admin/` | Next.js 16 | 3000 |
| `pwa/` | Next.js 16 (vitrine pública) | 3003 |

## Pré-requisitos

- Node.js 24+ (Dockerfiles usam `node:24-alpine`)
- **Postgres e Redis externos** — não são provisionados por este repositório. Copie os templates de env:

```bash
cp backend/.env.local.example backend/.env.local
cp admin/.env.local.example admin/.env.local
cp pwa/.env.local.example pwa/.env.local
```

Ajuste `DATABASE_URL` e `REDIS_URL` no `backend/.env.local` para suas instâncias.

Os scripts `npm run db:migrate` e `npm run db:seed` (em `backend/`) carregam automaticamente `.env.local` (fallback `.env`) via `scripts/load-env.mjs`.

`npm run start:dev` no backend (e `npm run dev` na raiz via Procfile) executa **`db:migrate` automaticamente** antes de subir o Nest — migrations pendentes são aplicadas de forma idempotente.

Para UAT containerizado, copie também `*.env.uat.example` → `.env.uat` em cada package.

Para ambientes não locais, copie `*.env.prod.example` → `.env.prod` e preencha com credenciais do ambiente (runbook interno).

## Após pull / nova migration

Se o schema do Postgres estiver desatualizado após um `git pull`, rode:

```bash
npm --prefix backend run db:migrate
```

No fluxo normal (`npm run dev`), o migrate roda sozinho via `prestart:dev`. Reinicie o backend ou rode migrate manualmente após pulls com novas migrations.

Validação opcional: `npm --prefix backend run db:check-schema` (também integrado ao `npm run smoke` quando `backend/.env.local` existe).

## Comandos (raiz)

```bash
npm run install:all   # root + backend + admin + pwa
npm run dev           # foreman: 3 apps em paralelo
npm run ci:lint
npm run ci:typecheck
npm run ci:test
npm run ci:build
npm run uat           # docker compose uat (precisa Docker + .env.uat)
npm run uat:down
npm run prod          # docker compose prod (requer .env.prod configurado)
npm run prod:down
npm run smoke         # install + ci:* (+ uat se Docker disponível)
```

`SKIP_UAT=1 npm run smoke` pula subida do compose quando Docker não estiver disponível.

## Verificação da fundação

O script `scripts/smoke-foundation.mjs` (`npm run smoke`) cobre instalação, lint, typecheck, testes, build e, quando Docker e `.env.uat` existirem, sobe e derruba o compose UAT.

Healthchecks: `GET /api/health/live` em backend, admin e pwa.

## Desenvolvimento com subdomínio por cidade

O admin resolve a cidade ativa pelo hostname. Para simular localmente, veja [`docs/dev-subdomain-setup.md`](docs/dev-subdomain-setup.md).

## Billing / checkout (E2E)

Cenários de checkout e webhooks de pagamento exigem stack completa e variáveis adicionais. Consulte [`admin/e2e/billing/README.md`](admin/e2e/billing/README.md) — não duplique credenciais de gateway no admin; chaves ficam no backend.

## Git hooks

`lefthook` — pre-commit lint por package; pre-push `vitest run`. Instalado via `npm run prepare`.
