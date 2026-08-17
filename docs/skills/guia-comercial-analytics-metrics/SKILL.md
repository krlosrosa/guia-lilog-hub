---
name: guia-comercial-analytics-metrics
description: Plano de medição do projeto guia-comercial — catálogo de eventos, parâmetros e custom dimensions (GA4 web). Fonte canônica em events-catalog.json. Consumido pela practice google-analytics-ga4.
~tokens: 700
---

# guia-comercial — Analytics & Métricas Customizadas

<!-- Este arquivo é a versão human-readable do plano de medição do projeto. -->
<!-- Edição de eventos/parâmetros acontece em events-catalog.json (fonte canônica) e este arquivo é atualizado. -->
<!-- As regras genéricas de GA4 vivem na practice L2; aqui ficam só os eventos CONCRETOS deste projeto. -->

## Regra de Ouro

1. **events-catalog.json** — source of truth (machine-readable)
2. **Este SKILL.md** — versão legível por humanos com rationale de cada evento/métrica
3. **`DIGEST.md`** — quick reference carregado por padrão no pipeline

Todo evento instrumentado no código **deve** existir aqui primeiro. Instrumentação sem entrada no catálogo é violação (ver Compliance Checklist da practice `google-analytics-ga4`).

## Convenção (herdada das practices L2)

- `snake_case`, começa com letra, sem espaços/acentos.
- Sem prefixos reservados: `ga_`, `firebase_`, `google_`.
- Parâmetros reutilizados entre eventos (ex: sempre `billing_type`).
- **Zero PII** em qualquer parâmetro (email/CPF/telefone/nome). LGPD.

---

## Eventos (GA4 / web)

| Evento | Key Event? | Parâmetros | Descrição |
|---|---|---|---|
| `owner_subscription_start_click` | — | `subscription_status` | Dono clicou em "Assinar Mensalidade" (011) |
| `owner_checkout_redirected` | — | `item_type`, `value` | Dono redirecionado para checkout hospedado do Asaas (013) |
| `owner_checkout_returned` | — | `checkout_result` | Dono retornou do Asaas para página de callback (013) |
| `owner_checkout_completed` | ✅ | `billing_type`, `item_type`, `value` | Fulfillment confirmado no polling — conversão primária (011/013) |
| `owner_addon_contracted` | ✅ | `item_type`, `billing_type`, `value` | Módulo ou serviço avulso contratado (011) |
| `franchisee_commission_viewed` | — | — | Painel de comissões visualizado (011) |
| `franchisee_client_monitored` | — | `client_payment_status` | Contato WhatsApp com cliente a partir do painel (011) |
| `admin_pricing_catalog_updated` | — | `config_target` | Preço por cidade ou catálogo global atualizado (011) |

---

## Custom Dimensions & Metrics (GA4)

### Dimensions

| Parâmetro | Display name | Scope | Descrição |
|---|---|---|---|
| `billing_type` | Billing Type | event | Método de pagamento (card \| pix) |
| `item_type` | Item Type | event | Tipo de item contratado (base \| module \| service) |
| `subscription_status` | Subscription Status | event | Status da assinatura no momento do evento |
| `checkout_result` | Checkout Result | event | Resultado na página de retorno do checkout hospedado (013) |

### Metrics

Nenhuma custom metric nesta fase (`value` usa o parâmetro padrão GA4 com currency BRL).

---

## Decisões & Rationale

- `owner_checkout_completed` e `owner_addon_contracted` são Key Events porque medem diretamente a conversão de monetização (objetivo central da task 011).
- Desde a task 013, o funil assíncrono é `owner_checkout_redirected` → `owner_checkout_returned` → `owner_checkout_completed` (Key Event só no fulfillment confirmado).
- `owner_invoice_paid_manual` foi removido na 013/015: faturas pendentes usam `invoice_url` do Asaas, sem QR inline.
- Nomes seguem o Journey Map do `design-handoff.md` da task 011 (nomes custom em vez de `purchase` recommended event — decisão deliberada para distinguir contratação recorrente de compra pontual; revisitar se e-commerce reporting do GA4 se tornar requisito).
- Identificadores internos (ex. `establishment_id`) NÃO são enviados como parâmetro — sem valor analítico agregado e reduz risco LGPD.

---

## Como manter

Quando o plano de medição mudar:

1. Editar `events-catalog.json` (fonte canônica)
2. Atualizar as tabelas deste `SKILL.md`
3. Atualizar `DIGEST.md` com os eventos-chave
4. Registrar novas custom dimensions/metrics no GA4 Admin (atenção à quota)
5. Refletir a forma tipada em `lib/analytics/events.ts` do app (ver practice `google-analytics-ga4`)
