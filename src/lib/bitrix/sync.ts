/**
 * Bitrix24 sync — modelo Leads → Negócios (Épico 7).
 *
 * Empurra mudanças do Setur Engage para o Bitrix:
 *   - syncLeadToBitrix(lead)        cria/atualiza Contato + Negócio do lead
 *   - syncStageChange(leadId, stage) reflete a mudança de estágio no Negócio
 *
 * ── MODELO Leads → Negócios ─────────────────────────────────────────────────
 * As LPs da agência trabalham no fluxo "Negócios" do Bitrix (crm.contact.add +
 * crm.deal.add), NÃO na entidade legada "Leads" do Bitrix. Seguimos o mesmo
 * padrão para reaproveitar pipeline, automações e relatórios já existentes:
 *
 *     lead (Setur Engage)
 *        ├─ crm.contact.add  → CONTATO no Bitrix  (pessoa: nome, telefone, email)
 *        └─ crm.deal.add     → NEGÓCIO no Bitrix  (CONTACT_ID + estágio + valor)
 *
 * Guardamos o id do NEGÓCIO em `leads.bitrix_lead_id` (é o vínculo principal do
 * lead com o CRM) e também em `deals.bitrix_deal_id` quando há um `deal` local.
 * O id do CONTATO fica em `lead.custom_fields.bitrix_contact_id` para reuso.
 *
 * Obs.: o método legado `crm.lead.add` existe no client por completude, mas o
 * fluxo padrão da agência é Contato+Negócio — é o que usamos aqui.
 *
 * Em dry-run (sem URL / fora de live) nada disso bate no Bitrix: o client loga e
 * devolve ids fake, e o sync devolve `dryRun: true`. O chamador decide se grava
 * os ids fake localmente (por padrão evitamos persistir ids fake — ver flag).
 */

import { callMethod } from "@/lib/bitrix/client";
import type { Lead } from "@/lib/database.types";

/**
 * MAPA DE ESTÁGIOS: estágio interno (nome do `stages` no Kanban) → STAGE_ID do
 * Bitrix no funil de Negócios (CATEGORY_ID padrão = 0).
 *
 * Os STAGE_IDs abaixo são os do funil PADRÃO do Bitrix (categoria 0). Em um
 * funil customizado eles têm o formato "C<categoryId>:<CODE>" (ex.: "C2:NEW").
 * AO IR LIVE: rodar `crm.dealcategory.stage.list` (ou `crm.status.list` p/ a
 * categoria) no portal do Bruno e substituir os valores por baixo se divergirem.
 *
 * Estágios internos (de supabase/seed.sql):
 *   Novo · Em contato · Qualificado · Reunião · Ganho · Perdido
 */
export const STAGE_MAP: Record<string, string> = {
  Novo: "NEW",
  "Em contato": "PREPARATION", // contato iniciado / preparando proposta
  Qualificado: "PREPAYMENT_INVOICE", // qualificado / em proposta
  Reunião: "EXECUTING", // reunião agendada / em negociação
  Ganho: "WON",
  Perdido: "LOSE",
};

/** Estágio padrão no Bitrix quando o nome interno não está mapeado. */
export const DEFAULT_BITRIX_STAGE = "NEW";

/** CATEGORY_ID (funil) do Bitrix onde os negócios entram. Ajustar ao ir live. */
export const BITRIX_CATEGORY_ID = 0;

/** Traduz um estágio interno para o STAGE_ID do Bitrix (com fallback). */
export function mapStageToBitrix(stageName?: string | null): string {
  if (!stageName) return DEFAULT_BITRIX_STAGE;
  return STAGE_MAP[stageName] ?? DEFAULT_BITRIX_STAGE;
}

type CustomFields = Record<string, unknown>;

/** Lê o id de contato Bitrix já guardado em custom_fields (se houver). */
function existingContactId(lead: Pick<Lead, "custom_fields">): string | null {
  const cf = (lead.custom_fields ?? {}) as CustomFields;
  const v = cf.bitrix_contact_id;
  return typeof v === "string" || typeof v === "number" ? String(v) : null;
}

/** Telefone no formato que o Bitrix espera: fields[PHONE] = [{ VALUE, VALUE_TYPE }]. */
function phoneField(phone?: string | null) {
  if (!phone) return undefined;
  return [{ VALUE: phone, VALUE_TYPE: "WORK" }];
}
function emailField(email?: string | null) {
  if (!email) return undefined;
  return [{ VALUE: email, VALUE_TYPE: "WORK" }];
}

export type SyncLeadInput = Pick<
  Lead,
  | "id"
  | "name"
  | "company"
  | "phone"
  | "email"
  | "source"
  | "bitrix_lead_id"
  | "custom_fields"
> & {
  /** Nome do estágio interno atual (resolvido pelo chamador via stages). */
  stageName?: string | null;
  /** Valor do negócio (se já houver um deal). Default 0. */
  value?: number | null;
};

export type SyncLeadResult = {
  ok: boolean;
  dryRun: boolean;
  /** ID do CONTATO no Bitrix. */
  contactId: string | null;
  /** ID do NEGÓCIO no Bitrix (vai para leads.bitrix_lead_id / deals.bitrix_deal_id). */
  dealId: string | null;
  error?: string;
};

/**
 * Cria (ou atualiza) o Contato + Negócio do lead no Bitrix.
 *
 * Estratégia idempotente leve:
 *   - Se o lead já tem `bitrix_lead_id` → é update do NEGÓCIO (crm.deal.update).
 *   - Senão → cria CONTATO (ou reusa o de custom_fields) + cria NEGÓCIO.
 *
 * NÃO grava no Supabase — devolve os ids para o chamador (Server Action)
 * persistir, respeitando o contexto de RLS de quem chama. Em dry-run os ids são
 * fake; o chamador normalmente NÃO deve persistir ids fake (checar `dryRun`).
 */
export async function syncLeadToBitrix(
  lead: SyncLeadInput,
): Promise<SyncLeadResult> {
  const stageId = mapStageToBitrix(lead.stageName);
  const value = lead.value ?? 0;

  // ── Caso UPDATE: o lead já está vinculado a um Negócio Bitrix. ──────────
  if (lead.bitrix_lead_id) {
    const upd = await callMethod("crm.deal.update", {
      id: lead.bitrix_lead_id,
      fields: {
        STAGE_ID: stageId,
        ...(value ? { OPPORTUNITY: value, CURRENCY_ID: "BRL" } : {}),
      },
    });
    return {
      ok: upd.ok,
      dryRun: upd.dryRun,
      contactId: existingContactId(lead),
      dealId: lead.bitrix_lead_id,
      error: upd.error,
    };
  }

  // ── Caso CREATE: garante CONTATO, depois cria NEGÓCIO. ─────────────────
  let contactId = existingContactId(lead);

  if (!contactId) {
    // Quebra o nome em NAME / LAST_NAME (Bitrix prefere separado).
    const [first, ...rest] = lead.name.trim().split(/\s+/);
    const contact = await callMethod("crm.contact.add", {
      fields: {
        NAME: first ?? lead.name,
        LAST_NAME: rest.join(" ") || undefined,
        COMPANY_TITLE: lead.company ?? undefined,
        SOURCE_ID: lead.source ?? undefined,
        PHONE: phoneField(lead.phone),
        EMAIL: emailField(lead.email),
        TYPE_ID: "CLIENT",
        OPENED: "Y",
      },
    });
    if (!contact.ok) {
      return {
        ok: false,
        dryRun: contact.dryRun,
        contactId: null,
        dealId: null,
        error: contact.error ?? "Falha ao criar contato.",
      };
    }
    contactId = contact.id;
  }

  const deal = await callMethod("crm.deal.add", {
    fields: {
      TITLE: lead.company ? `${lead.name} — ${lead.company}` : lead.name,
      CONTACT_ID: contactId ?? undefined,
      CATEGORY_ID: BITRIX_CATEGORY_ID,
      STAGE_ID: stageId,
      OPPORTUNITY: value,
      CURRENCY_ID: "BRL",
      SOURCE_ID: lead.source ?? undefined,
      OPENED: "Y",
      // Rastreabilidade: amarra o negócio ao lead do Setur Engage.
      COMMENTS: `Setur Engage lead ${lead.id}`,
    },
  });

  return {
    ok: deal.ok,
    dryRun: deal.dryRun,
    contactId,
    dealId: deal.id,
    error: deal.error,
  };
}

export type SyncStageResult = {
  ok: boolean;
  dryRun: boolean;
  dealId: string | null;
  error?: string;
};

/**
 * Reflete uma mudança de estágio no NEGÓCIO Bitrix correspondente.
 *
 * @param bitrixDealId  id do Negócio (leads.bitrix_lead_id). Se vazio, no-op:
 *                      o lead ainda não foi sincronizado → chamar syncLeadToBitrix.
 * @param stageName     nome do estágio interno (será traduzido pelo STAGE_MAP).
 */
export async function syncStageChange(
  bitrixDealId: string | null | undefined,
  stageName: string | null | undefined,
): Promise<SyncStageResult> {
  if (!bitrixDealId) {
    return {
      ok: false,
      dryRun: process.env.INTEGRATIONS_MODE !== "live",
      dealId: null,
      error: "Lead sem bitrix_lead_id — sincronize o lead antes (syncLeadToBitrix).",
    };
  }

  const stageId = mapStageToBitrix(stageName);
  const upd = await callMethod("crm.deal.update", {
    id: bitrixDealId,
    fields: { STAGE_ID: stageId },
  });

  return {
    ok: upd.ok,
    dryRun: upd.dryRun,
    dealId: bitrixDealId,
    error: upd.error,
  };
}
