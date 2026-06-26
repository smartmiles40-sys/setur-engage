/**
 * Webhook de ENTRADA Bitrix24 → Setur Engage (Épico 7).
 *
 * Recebe eventos de alteração de Negócio/Contato vindos do Bitrix (via "Outgoing
 * webhook" / evento ONCRMDEALUPDATE etc.) e reconcilia o estado LOCAL:
 *   - casa o negócio por `deals.bitrix_deal_id` (ou `leads.bitrix_lead_id`);
 *   - atualiza estágio/valor/status local a partir do estágio Bitrix recebido;
 *   - registra uma `activity` type 'stage_change' na timeline quando o estágio muda.
 *
 * Usa `createAdminClient` (service role) porque o Bitrix não carrega sessão
 * Supabase — o `proxy.ts` já isenta `/api/bitrix` do fluxo de cookies. Em
 * produção a autenticidade vem do `application_token` que o Bitrix envia no
 * corpo do evento: comparar com `BITRIX_INBOUND_TOKEN` (a configurar ao ir live).
 *
 * ── SHAPE ESPERADO DO PAYLOAD ───────────────────────────────────────────────
 * O Bitrix manda EVENTOS de webhook de saída como form-urlencoded:
 *
 *   event=ONCRMDEALUPDATE
 *   data[FIELDS][ID]=1234
 *   ts=1719324000
 *   auth[application_token]=<token>
 *
 * O evento NÃO traz os campos completos do negócio — só o ID. Para saber o
 * STAGE_ID atual normalmente faríamos um `crm.deal.get`. Para manter o webhook
 * autossuficiente e testável em mock, ACEITAMOS TAMBÉM um envelope JSON
 * enriquecido (que um middleware/n8n pode montar, ou que mandamos nos testes):
 *
 *   {
 *     "event": "ONCRMDEALUPDATE",          // ONCRMDEALUPDATE | ONCRMDEALADD | ONCRMDEALDELETE
 *     "deal_id": "1234",                    // == data[FIELDS][ID]
 *     "stage_id": "WON",                    // STAGE_ID atual no Bitrix (opcional)
 *     "opportunity": 4500,                  // valor (opcional)
 *     "title": "Fulano — Empresa",          // (opcional)
 *     "auth": { "application_token": "..." }
 *   }
 *
 * Mapeamos STAGE_ID Bitrix → estágio interno via BITRIX_STAGE_TO_INTERNAL.
 * Se o evento só trouxer o ID (sem stage_id), gravamos o vínculo/observamos mas
 * não conseguimos mudar o estágio local — em live, plugar um crm.deal.get aqui.
 */

import { NextResponse, type NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { STAGE_MAP } from "@/lib/bitrix/sync";
import type { LeadStatus } from "@/lib/database.types";

// Webhooks nunca devem ser cacheados/prerenderizados.
export const dynamic = "force-dynamic";

type AnyRecord = Record<string, unknown>;

function asRecord(v: unknown): AnyRecord {
  return v && typeof v === "object" ? (v as AnyRecord) : {};
}
function str(v: unknown): string | null {
  if (typeof v === "string") return v.trim() || null;
  if (typeof v === "number") return String(v);
  return null;
}
function num(v: unknown): number | null {
  if (typeof v === "number") return Number.isFinite(v) ? v : null;
  if (typeof v === "string" && v.trim() !== "") {
    const n = Number(v);
    return Number.isFinite(n) ? n : null;
  }
  return null;
}

/**
 * Mapa REVERSO: STAGE_ID Bitrix → nome do estágio interno.
 * Derivado de STAGE_MAP (sync.ts) para manter uma única fonte de verdade.
 * (Se dois nomes internos apontarem ao mesmo STAGE_ID, fica o primeiro.)
 */
const BITRIX_STAGE_TO_INTERNAL: Record<string, string> = Object.fromEntries(
  Object.entries(STAGE_MAP).map(([internal, bitrix]) => [bitrix, internal]),
);

/** Estágios Bitrix que indicam negócio fechado (won/lost). */
function statusFromBitrixStage(stageId: string): LeadStatus | null {
  const s = stageId.toUpperCase();
  if (s.includes("WON")) return "ganho";
  if (s.includes("LOSE") || s.includes("LOST")) return "perdido";
  return null;
}

type ParsedEvent = {
  event: string;
  dealId: string | null;
  contactId: string | null;
  stageId: string | null;
  opportunity: number | null;
  title: string | null;
  appToken: string | null;
};

/** Lê o corpo: aceita JSON OU form-urlencoded (formato nativo do Bitrix). */
async function readBody(request: NextRequest): Promise<AnyRecord> {
  const ctype = request.headers.get("content-type") ?? "";
  if (ctype.includes("application/json")) {
    return asRecord(await request.json().catch(() => ({})));
  }
  // form-urlencoded: data[FIELDS][ID]=.. → reconstruímos só o que importa.
  const text = await request.text().catch(() => "");
  const params = new URLSearchParams(text);
  const flat: AnyRecord = {};
  for (const [k, v] of params.entries()) flat[k] = v;
  return flat;
}

/** Normaliza tanto o JSON enriquecido quanto o form nativo do Bitrix. */
function parseEvent(body: AnyRecord): ParsedEvent {
  const event = (str(body.event) ?? "").toUpperCase();

  // JSON enriquecido (caminho preferido / mock).
  const jsonDeal = str(body.deal_id) ?? str(body.dealId);
  const jsonContact = str(body.contact_id) ?? str(body.contactId);
  const jsonStage = str(body.stage_id) ?? str(body.stageId);
  const jsonOpp = num(body.opportunity);
  const jsonTitle = str(body.title);
  const jsonAuth = asRecord(body.auth);
  const jsonToken = str(jsonAuth.application_token);

  // Form nativo do Bitrix: data[FIELDS][ID] + auth[application_token].
  const formDealId = str(body["data[FIELDS][ID]"]);
  const formToken = str(body["auth[application_token]"]);

  // ENTITY_TYPE_ID 3 = contato; o evento ONCRMCONTACT* manda esse FIELDS[ID].
  const isContactEvent = event.includes("CONTACT");

  return {
    event,
    dealId: jsonDeal ?? (isContactEvent ? null : formDealId),
    contactId: jsonContact ?? (isContactEvent ? formDealId : null),
    stageId: jsonStage,
    opportunity: jsonOpp,
    title: jsonTitle,
    appToken: jsonToken ?? formToken,
  };
}

export async function POST(request: NextRequest) {
  const body = await readBody(request);
  const evt = parseEvent(body);

  // ── Autenticidade (opcional até ir live). ──────────────────────────────
  // Se BITRIX_INBOUND_TOKEN estiver setado, exigimos que o evento bata.
  const expected = process.env.BITRIX_INBOUND_TOKEN;
  if (expected && evt.appToken !== expected) {
    return NextResponse.json(
      { ok: false, error: "application_token inválido." },
      { status: 401 },
    );
  }

  // Sem nada para casar → 200 (não reenfileira no Bitrix).
  if (!evt.dealId && !evt.contactId) {
    return NextResponse.json({ ok: true, skipped: "sem deal_id/contact_id" });
  }

  const supabase = createAdminClient();

  // ── Eventos só de CONTATO: nada a reconciliar em deals/leads por ora. ──
  if (!evt.dealId && evt.contactId) {
    return NextResponse.json({
      ok: true,
      kind: "contact",
      note: "evento de contato registrado (sem ação local).",
    });
  }

  const dealId = evt.dealId as string;

  // DELETE: marca o vínculo como perdido localmente (não apaga o lead).
  if (evt.event.includes("DELETE")) {
    const { data: lead } = await supabase
      .from("leads")
      .select("id")
      .eq("bitrix_lead_id", dealId)
      .maybeSingle();
    if (lead) {
      await supabase
        .from("leads")
        .update({ status: "perdido" })
        .eq("id", lead.id);
      await supabase.from("activities").insert({
        lead_id: lead.id,
        type: "stage_change",
        outcome: "Negócio removido no Bitrix",
        payload: { source: "bitrix", event: evt.event, bitrix_deal_id: dealId },
      });
    }
    return NextResponse.json({ ok: true, kind: "delete", matched: Boolean(lead) });
  }

  // ── Casa o negócio: primeiro por deals, depois por leads. ──────────────
  const { data: deal } = await supabase
    .from("deals")
    .select("id, lead_id")
    .eq("bitrix_deal_id", dealId)
    .maybeSingle();

  const { data: leadByBitrix } = await supabase
    .from("leads")
    .select("id, stage_id, status, pipeline_id")
    .eq("bitrix_lead_id", dealId)
    .maybeSingle();

  const leadId = deal?.lead_id ?? leadByBitrix?.id ?? null;

  if (!leadId) {
    // Não conhecemos esse negócio ainda → 200 para não reenfileirar.
    return NextResponse.json({
      ok: true,
      kind: "deal",
      matched: false,
      note: "bitrix_deal_id desconhecido localmente.",
    });
  }

  // Atualiza o `deal` local (valor) se existir e veio opportunity.
  if (deal && evt.opportunity != null) {
    await supabase
      .from("deals")
      .update({ value: evt.opportunity })
      .eq("id", deal.id);
  }

  // Sem stage_id no evento → só confirmamos o match (em live faria deal.get).
  if (!evt.stageId) {
    return NextResponse.json({
      ok: true,
      kind: "deal",
      matched: true,
      lead_id: leadId,
      note: "evento sem stage_id; vínculo confirmado, estágio não alterado.",
    });
  }

  // ── Traduz STAGE_ID Bitrix → estágio interno e aplica. ─────────────────
  const internalStageName = BITRIX_STAGE_TO_INTERNAL[evt.stageId] ?? null;
  const wonLost = statusFromBitrixStage(evt.stageId);

  // Resolve o uuid do stage interno pelo nome (no pipeline do lead, se houver).
  let newStageId: string | null = null;
  if (internalStageName) {
    let q = supabase
      .from("stages")
      .select("id, pipeline_id")
      .eq("name", internalStageName);
    if (leadByBitrix?.pipeline_id) {
      q = q.eq("pipeline_id", leadByBitrix.pipeline_id);
    }
    const { data: stageRow } = await q.limit(1).maybeSingle();
    newStageId = stageRow?.id ?? null;
  }

  const leadUpdate: { stage_id?: string; status?: LeadStatus } = {};
  if (newStageId) leadUpdate.stage_id = newStageId;
  if (wonLost) leadUpdate.status = wonLost;

  let changed = false;
  if (Object.keys(leadUpdate).length > 0) {
    const { error: updErr } = await supabase
      .from("leads")
      .update(leadUpdate)
      .eq("id", leadId);
    if (updErr) {
      return NextResponse.json(
        { ok: false, error: updErr.message },
        { status: 500 },
      );
    }
    changed = true;
  }

  // Espelha status ganho/perdido no deal local também.
  // (deals.status é texto livre; default 'aberto' — usamos o vocabulário PT.)
  if (deal && wonLost) {
    await supabase
      .from("deals")
      .update({ status: wonLost, stage: evt.stageId })
      .eq("id", deal.id);
  }

  // Timeline: registra o stage_change vindo do Bitrix.
  if (changed) {
    await supabase.from("activities").insert({
      lead_id: leadId,
      type: "stage_change",
      outcome: internalStageName
        ? `Estágio atualizado via Bitrix → ${internalStageName}`
        : `Estágio Bitrix → ${evt.stageId}`,
      payload: {
        source: "bitrix",
        event: evt.event,
        bitrix_deal_id: dealId,
        bitrix_stage_id: evt.stageId,
        internal_stage: internalStageName,
      },
    });
  }

  return NextResponse.json({
    ok: true,
    kind: "deal",
    matched: true,
    lead_id: leadId,
    stage_changed: changed,
    internal_stage: internalStageName,
  });
}

/** Health-check / verificação do webhook (Bitrix faz handshake GET ao salvar). */
export async function GET() {
  return NextResponse.json({ ok: true, provider: "bitrix24", endpoint: "webhook" });
}
