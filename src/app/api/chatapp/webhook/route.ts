/**
 * Webhook de saída do ChatApp → Setur Engage.
 * (Épico 6 — WhatsApp. Provider: ChatApp / WhatsApp Cloud API oficial.)
 *
 * Recebe eventos de mensagem (entrada/saída/status) e:
 *   1. grava/atualiza em `wa_messages`;
 *   2. cria uma `activity` type 'whatsapp' no lead casado por telefone.
 *
 * Usa `createAdminClient` (service role) porque o ChatApp não carrega sessão
 * Supabase — o proxy.ts já isenta /api/chatapp do fluxo de cookies. Em produção
 * a autenticidade vem de um segredo/assinatura do ChatApp (a configurar ao ir
 * live: comparar header/`?token=` com um CHATAPP_WEBHOOK_SECRET).
 *
 * ── SHAPE ESPERADO DO PAYLOAD ───────────────────────────────────────────────
 * O ChatApp envia JSON. Tratamos um envelope tolerante (campos podem variar
 * conforme a versão da API — normalizamos vários aliases). Exemplo:
 *
 * {
 *   "type": "message",                 // "message" | "status" | "ack"
 *   "event": "incoming",               // "incoming" | "outgoing" (alias de direção)
 *   "license_id": "lic_123",
 *   "message": {
 *     "id": "wamid.HBg..." ,           // id externo da mensagem (WhatsApp)
 *     "from": "5511999998888",         // remetente (entrada)
 *     "to":   "5511888887777",         // destinatário (saída)
 *     "chatId": "5511999998888@c.us",  // alternativa a from/to
 *     "fromMe": false,                 // true => outbound
 *     "type": "text",                  // "text" | "image" | "document" | ...
 *     "text": { "body": "Olá!" },      // corpo (também aceitamos body string)
 *     "media": { "url": "https://..." },
 *     "status": "delivered",           // p/ eventos de status: sent|delivered|read|failed
 *     "timestamp": 1719324000
 *   }
 * }
 *
 * Para eventos de STATUS (sem corpo novo) só atualizamos `wa_messages.status`
 * do `external_message_id` correspondente — não duplicamos atividade.
 */

import { NextResponse, type NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { normalizePhone, mapMessageToLead } from "@/lib/whatsapp/chatapp";
import type { WaDirection } from "@/lib/database.types";

// Webhooks nunca devem ser cacheados/prerenderizados.
export const dynamic = "force-dynamic";

type AnyRecord = Record<string, unknown>;

function asRecord(v: unknown): AnyRecord {
  return v && typeof v === "object" ? (v as AnyRecord) : {};
}
function str(v: unknown): string | null {
  if (typeof v === "string") return v;
  if (typeof v === "number") return String(v);
  return null;
}

type ParsedEvent = {
  kind: "message" | "status";
  direction: WaDirection;
  externalMessageId: string | null;
  phone: string | null;
  body: string | null;
  mediaUrl: string | null;
  status: string | null;
};

/** Extrai chatId/from/to em telefone normalizado. */
function pickPhone(msg: AnyRecord, direction: WaDirection): string | null {
  const chatId = str(msg.chatId) ?? str(msg.chat_id);
  // chatId costuma vir como "<numero>@c.us".
  const fromChat = chatId ? chatId.split("@")[0] : null;
  // Em saída o "outro lado" é o destinatário; em entrada é o remetente.
  const candidate =
    fromChat ??
    (direction === "outbound"
      ? str(msg.to) ?? str(msg.recipient)
      : str(msg.from) ?? str(msg.author) ?? str(msg.sender));
  return candidate ? normalizePhone(candidate) : null;
}

/** Normaliza o envelope do ChatApp num evento interno. */
function parsePayload(payload: AnyRecord): ParsedEvent | null {
  const message = asRecord(payload.message ?? payload.data ?? payload);

  const typeTop = (str(payload.type) ?? "").toLowerCase();
  const eventTop = (str(payload.event) ?? "").toLowerCase();

  const fromMe = message.fromMe === true || message.from_me === true;
  const eventStr = `${typeTop} ${eventTop}`;
  const looksOutbound =
    fromMe ||
    eventStr.includes("outgoing") ||
    eventStr.includes("outbound") ||
    eventStr.includes("sent");
  const direction: WaDirection = looksOutbound ? "outbound" : "inbound";

  // Status puro (ack/delivery) — sem corpo novo.
  const statusVal =
    str(message.status) ?? str(payload.status) ?? null;
  const isStatusOnly =
    typeTop === "status" ||
    typeTop === "ack" ||
    eventTop === "status" ||
    eventTop === "ack";

  const externalMessageId =
    str(message.id) ?? str(message.messageId) ?? str(message.message_id);

  // Corpo: aceita text.body, text string, body, caption.
  const textObj = asRecord(message.text);
  const body =
    str(textObj.body) ??
    str(message.text) ??
    str(message.body) ??
    str(message.caption);

  const mediaObj = asRecord(message.media);
  const mediaUrl =
    str(mediaObj.url) ?? str(message.mediaUrl) ?? str(message.media_url);

  const phone = pickPhone(message, direction);

  if (isStatusOnly && !body) {
    return {
      kind: "status",
      direction,
      externalMessageId,
      phone,
      body: null,
      mediaUrl: null,
      status: statusVal,
    };
  }

  // Mensagem precisa de pelo menos corpo ou mídia para valer.
  if (!body && !mediaUrl) return null;

  return {
    kind: "message",
    direction,
    externalMessageId,
    phone,
    body,
    mediaUrl,
    status: statusVal ?? "received",
  };
}

export async function POST(request: NextRequest) {
  let payload: AnyRecord;
  try {
    payload = asRecord(await request.json());
  } catch {
    return NextResponse.json({ ok: false, error: "JSON inválido." }, { status: 400 });
  }

  const event = parsePayload(payload);
  if (!event) {
    // 200 para o ChatApp não reenfileirar eventos que não nos interessam.
    return NextResponse.json({ ok: true, skipped: true });
  }

  const supabase = createAdminClient();

  // ── Evento de STATUS: só atualiza a mensagem existente. ────────────────
  if (event.kind === "status") {
    if (event.externalMessageId && event.status) {
      await supabase
        .from("wa_messages")
        .update({ status: event.status })
        .eq("external_message_id", event.externalMessageId);
    }
    return NextResponse.json({ ok: true, kind: "status" });
  }

  // ── Idempotência: ignora reentrega da mesma mensagem. ──────────────────
  if (event.externalMessageId) {
    const { data: existing } = await supabase
      .from("wa_messages")
      .select("id")
      .eq("external_message_id", event.externalMessageId)
      .maybeSingle();
    if (existing) {
      return NextResponse.json({ ok: true, duplicate: true });
    }
  }

  const leadId = await mapMessageToLead(supabase, event.phone);

  const { data: inserted, error: insErr } = await supabase
    .from("wa_messages")
    .insert({
      lead_id: leadId,
      direction: event.direction,
      body: event.body,
      media_url: event.mediaUrl,
      external_message_id: event.externalMessageId,
      status: event.status,
    })
    .select("id")
    .single();

  if (insErr) {
    return NextResponse.json(
      { ok: false, error: insErr.message },
      { status: 500 },
    );
  }

  // ── Timeline: activity 'whatsapp' no lead casado (se houver). ──────────
  if (leadId) {
    await supabase.from("activities").insert({
      lead_id: leadId,
      type: "whatsapp",
      outcome: event.direction === "inbound" ? "Mensagem recebida" : "Mensagem enviada",
      payload: {
        direction: event.direction,
        body: event.body,
        media_url: event.mediaUrl,
        external_message_id: event.externalMessageId,
        wa_message_id: inserted.id,
        provider: "chatapp",
      },
    });
  }

  return NextResponse.json({
    ok: true,
    kind: "message",
    matched_lead: Boolean(leadId),
    wa_message_id: inserted.id,
  });
}

/** Health-check / verificação do webhook (alguns provedores fazem GET). */
export async function GET() {
  return NextResponse.json({ ok: true, provider: "chatapp", endpoint: "webhook" });
}
