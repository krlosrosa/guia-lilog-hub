<!-- ~tokens: 250 -->
# guia-comercial — Analytics & Métricas Quick Reference

> **Source of truth:** `events-catalog.json`. Full details: `SKILL.md`. Regras genéricas: practice `google-analytics-ga4` (web).

## Regra
Todo evento no código existe primeiro no catálogo. `snake_case`, sem prefixo reservado, **zero PII**.

## Eventos-chave (GA4)
- `owner_checkout_completed` ✅ Key Event — `billing_type`, `item_type`, `value` — conversão após fulfillment confirmado no polling (011/013)
- `owner_checkout_redirected` — `item_type`, `value` — redirecionamento para checkout hospedado (013)
- `owner_checkout_returned` — `checkout_result` — retorno do Asaas para callback (013)
- `owner_addon_contracted` ✅ Key Event — `item_type`, `billing_type`, `value` — módulo/serviço contratado (011)
- `owner_subscription_start_click` — `subscription_status` — intenção de assinar (011)
- `franchisee_commission_viewed` — painel de comissões (011)
- `franchisee_client_monitored` — `client_payment_status` — contato WhatsApp (011)
- `admin_pricing_catalog_updated` — `config_target` — política comercial alterada (011)
- `owner_reviews_viewed` — `review_state` — abertura da tela de Avaliações (023)
- `owner_review_filter_applied` — `review_filter` — filtro/ordenação da lista (023)
- `owner_review_reply_submitted` — `review_rating` — resposta pública publicada (023)
- `owner_review_reply_updated` — resposta editada ou removida (023)
- `owner_review_reported` — `review_report_reason` — denúncia enviada (023)
- `pwa_cinema_tab_view` — abertura da aba Cinema no PWA (036)
- `pwa_cinema_ticket_click` ✅ Key Event — clique em Comprar ingresso externo (036)
- `pwa_cinema_clear_filters` — limpar filtros na aba Cinema (036)
- `pwa_cinema_week_changed` — `week_direction` — navegação de semana (036)

## Custom Dimensions
- `billing_type` (event) · `item_type` (event) · `subscription_status` (event) · `checkout_result` (event)
- `review_state` (event) · `review_filter` (event) · `review_rating` (event) · `review_report_reason` (event)
- `week_direction` (event)
- quota: 50 event / 25 user / 10 item dims · 50 metrics

## Manutenção
1. editar `events-catalog.json` → 2. atualizar SKILL.md/DIGEST.md → 3. registrar dims no GA4 Admin → 4. refletir em `lib/analytics/events.ts`.
