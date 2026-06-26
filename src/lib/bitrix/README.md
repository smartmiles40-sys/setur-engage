# Integração Bitrix24 — Épico 7 (Leads → Negócios)

Sync bidirecional entre o **Setur Engage** e o **Bitrix24**, no modelo
**Leads → Negócios** (mesmo padrão que as LPs da agência já usam:
`crm.contact.add` + `crm.deal.add`).

Hoje roda em **DRY-RUN/MOCK**: nada bate no Bitrix até a URL do webhook e
`INTEGRATIONS_MODE=live` estarem configurados.

## Arquivos

| Arquivo | Papel |
| --- | --- |
| `src/lib/bitrix/client.ts` | Wrapper do REST. `callMethod(method, params)`. Dry-run loga e devolve id fake. |
| `src/lib/bitrix/sync.ts` | `syncLeadToBitrix`, `syncStageChange` e o **mapa de estágios** (`STAGE_MAP`). |
| `src/app/api/bitrix/webhook/route.ts` | Webhook de **entrada** (Bitrix → nós). Reconcilia `leads`/`deals` locais. |

## Modelo Leads → Negócios

A agência **não usa a entidade "Lead" legada do Bitrix**. Trabalha o funil de
**Negócios** (Deals). Seguimos o mesmo fluxo para reaproveitar pipeline,
automações e relatórios já configurados no portal:

```
lead (Setur Engage)
   ├─ crm.contact.add  → CONTATO no Bitrix   (pessoa: NAME, PHONE, EMAIL)
   └─ crm.deal.add     → NEGÓCIO no Bitrix    (CONTACT_ID + STAGE_ID + OPPORTUNITY)
```

Vínculos guardados localmente:

| Local | Guarda |
| --- | --- |
| `leads.bitrix_lead_id` | ID do **Negócio** Bitrix (vínculo principal do lead com o CRM) |
| `deals.bitrix_deal_id` | ID do mesmo Negócio (quando há um `deal` local) |
| `leads.custom_fields.bitrix_contact_id` | ID do **Contato** Bitrix (reuso em updates) |

> O método legado `crm.lead.add` existe no client por completude, mas o fluxo
> padrão (e o que `sync.ts` usa) é **Contato + Negócio**.

## Mapeamento de estágios (interno → Bitrix)

Fonte única: `STAGE_MAP` em `src/lib/bitrix/sync.ts`. O webhook de entrada usa o
**mapa reverso** automaticamente.

| Estágio interno (Kanban) | STAGE_ID Bitrix (funil padrão, CATEGORY_ID 0) | Observação |
| --- | --- | --- |
| `Novo` | `NEW` | entrada |
| `Em contato` | `PREPARATION` | contato iniciado |
| `Qualificado` | `PREPAYMENT_INVOICE` | qualificado / proposta |
| `Reunião` | `EXECUTING` | reunião / negociação |
| `Ganho` | `WON` | fecha como `status = ganho` local |
| `Perdido` | `LOSE` | fecha como `status = perdido` local |

Fallback: estágio interno não mapeado → `NEW` (`DEFAULT_BITRIX_STAGE`).

> **Funil customizado:** num funil não-padrão os STAGE_IDs viram
> `C<categoryId>:<CODE>` (ex.: `C2:NEW`). Ao ir live, rode
> `crm.dealcategory.stage.list` (ou `crm.status.list`) no portal do Bruno e
> ajuste `STAGE_MAP` + `BITRIX_CATEGORY_ID`.

## Variáveis de ambiente

```bash
# CRM: Bitrix24 (Épico 7)
BITRIX_WEBHOOK_URL=          # URL do webhook de ENTRADA (com user+token embutidos)
INTEGRATIONS_MODE=mock       # mock | live  (live destrava o fetch real)

# Opcional, recomendado para o webhook de SAÍDA do Bitrix:
BITRIX_INBOUND_TOKEN=        # application_token esperado; se setado, é validado
```

Formato da `BITRIX_WEBHOOK_URL` (webhook de entrada do Bitrix):

```
https://<portal>.bitrix24.com.br/rest/<user_id>/<token>/
```

O `client.ts` anexa `<metodo>.json` ao final (ex.: `.../crm.deal.add.json`).

## Sync de SAÍDA (nós → Bitrix)

```ts
import { syncLeadToBitrix, syncStageChange } from "@/lib/bitrix/sync";

// Ao criar/atualizar um lead (numa Server Action):
const r = await syncLeadToBitrix({
  id, name, company, phone, email, source,
  bitrix_lead_id, custom_fields,
  stageName: "Novo",   // nome do estágio interno atual
  value: 0,
});
// Persistir r.dealId em leads.bitrix_lead_id e r.contactId em
// custom_fields.bitrix_contact_id — SOMENTE quando !r.dryRun.

// Ao mudar de estágio:
await syncStageChange(lead.bitrix_lead_id, "Reunião");
```

Em dry-run `r.dryRun === true` e os ids são fake (`900000+`): **não persistir**.

## Webhook de ENTRADA (Bitrix → nós)

`POST /api/bitrix/webhook` — reconcilia `leads`/`deals` casando por
`bitrix_deal_id` / `bitrix_lead_id`, traduz o `STAGE_ID` Bitrix de volta para o
estágio interno, e grava uma `activity` `stage_change` na timeline.

Aceita dois formatos:

1. **Form nativo do Bitrix** (webhook de saída):
   `event=ONCRMDEALUPDATE&data[FIELDS][ID]=1234&auth[application_token]=...`
   — traz só o ID; o estágio não vem no evento (em live, plugar `crm.deal.get`).

2. **JSON enriquecido** (preferido / usado nos testes e por um middleware/n8n):

```json
{
  "event": "ONCRMDEALUPDATE",
  "deal_id": "1234",
  "stage_id": "WON",
  "opportunity": 4500,
  "auth": { "application_token": "..." }
}
```

Eventos suportados: `ONCRMDEALADD`, `ONCRMDEALUPDATE`, `ONCRMDEALDELETE`
(delete → marca o lead local como `perdido`). Eventos de contato são aceitos e
respondidos com 200 sem ação local.

`proxy.ts` já isenta `/api/bitrix` do fluxo de cookies; o handler usa
`createAdminClient` (service role).

### Configurar o webhook de saída no Bitrix

1. Bitrix → **Configurações → Desenvolvedores → Outro → Webhook de saída**.
2. Eventos: `ONCRMDEALADD`, `ONCRMDEALUPDATE`, `ONCRMDEALDELETE`.
3. URL do handler: `{NEXT_PUBLIC_APP_URL}/api/bitrix/webhook`.
4. Copie o **application token** gerado e cole em `BITRIX_INBOUND_TOKEN`.

> O evento nativo do Bitrix não inclui o `STAGE_ID`. Para o estágio chegar no
> evento (sem um `crm.deal.get` extra), aponte o webhook para um pequeno
> middleware/n8n que enriquece com `stage_id`/`opportunity` antes de repassar —
> ou implemente o `crm.deal.get` no handler (TODO marcado no código).

## O que falta para ir LIVE

- [ ] **`BITRIX_WEBHOOK_URL`** — webhook de entrada do Bitrix do Bruno.
- [ ] **`INTEGRATIONS_MODE=live`** — destrava o `fetch` real no `client.ts`.
- [ ] **Confirmar IDs** de pipeline/estágio reais (`crm.dealcategory.stage.list`)
      e ajustar `STAGE_MAP` / `BITRIX_CATEGORY_ID` se o funil não for o padrão.
- [ ] **`SOURCE_ID`** — mapear a origem dos leads para o `SOURCE_ID` do portal
      (as LPs usam valores como `39`, `UC_5H0PAY` por expedição).
- [ ] **Webhook de saída** configurado + `BITRIX_INBOUND_TOKEN` preenchido.
- [ ] **(Opcional)** `crm.deal.get` no handler de entrada para buscar o estágio
      quando o evento nativo trouxer só o ID.
- [ ] **Persistência dos ids** nas Server Actions de lead/deal (gravar
      `bitrix_lead_id`/`bitrix_deal_id` quando `!dryRun`). Os módulos de
      Prospecção (Épico 2) chamam `syncLeadToBitrix` no create/stage-change.
