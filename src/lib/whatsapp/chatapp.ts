/**
 * ChatApp client — WhatsApp (Épico 6).
 *
 * Provider: CHATAPP (chatapp.online) rodando sobre WhatsApp Cloud API oficial.
 * Modelo de integração: embed via iFrame + webhook de saída + REST para envio.
 *
 * ── MODO MOCK ──────────────────────────────────────────────────────────────
 * Enquanto `INTEGRATIONS_MODE !== "live"` NÃO há fetch real para o ChatApp:
 * `sendMessage` simula o envio e devolve um id fake determinístico. Isso deixa
 * o build verde e o fluxo navegável (envio grava em `wa_messages`) sem chaves.
 *
 * ── O QUE FALTA PARA IR LIVE ────────────────────────────────────────────────
 * 1. Variáveis de ambiente (conta ChatApp já assinada — pegar no painel):
 *      CHATAPP_API_URL          ex: https://api.chatapp.online/v1
 *      CHATAPP_API_TOKEN        token de API (header Authorization)
 *      CHATAPP_LICENSE_ID       id da licença/canal WhatsApp Cloud
 *      NEXT_PUBLIC_CHATAPP_WIDGET_URL   URL do widget para o <iframe>
 *    e por fim:
 *      INTEGRATIONS_MODE=live   (destrava o fetch real)
 * 2. Configurar o WEBHOOK DE SAÍDA do ChatApp apontando para:
 *      {APP_URL}/api/chatapp/webhook   (POST)
 *    para receber mensagens de entrada/saída/status na nossa timeline.
 * 3. Conferir o shape real do payload de webhook (documentado em
 *    src/app/api/chatapp/webhook/route.ts) e ajustar o parser se divergir.
 * 4. Conferir o contrato real do endpoint de envio (path/campos) — o que está
 *    aqui (`/messages`, `{ chatId, type, text }`) é a melhor aproximação da doc
 *    e deve ser validado contra a API real ao plugar as chaves.
 *
 * Nada aqui importa cliente de browser; é seguro usar no servidor
 * (Server Actions, Route Handlers, jobs/cron).
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/database.types";

type DB = SupabaseClient<Database>;

const API_URL = process.env.CHATAPP_API_URL ?? "";
const API_TOKEN = process.env.CHATAPP_API_TOKEN ?? "";
const LICENSE_ID = process.env.CHATAPP_LICENSE_ID ?? "";

/** Só faz chamadas reais quando explicitamente em modo "live". */
export function isLive() {
  return process.env.INTEGRATIONS_MODE === "live";
}

/**
 * Normaliza telefone para dígitos com DDI (E.164 sem o "+").
 * Aplica heurística BR: se vier sem DDI (10–11 dígitos), prefixa 55.
 * Retorna "" quando não há dígitos suficientes para ser um número.
 */
export function normalizePhone(raw?: string | null): string {
  if (!raw) return "";
  let digits = raw.replace(/\D+/g, "");
  if (!digits) return "";
  // Tira zeros de tronco à esquerda (ex.: "0xx").
  digits = digits.replace(/^0+/, "");
  // Número nacional BR (DDD + número) sem DDI → assume Brasil (55).
  if (digits.length >= 10 && digits.length <= 11) {
    digits = `55${digits}`;
  }
  return digits;
}

/** Dois telefones são o "mesmo" se os últimos 8 dígitos coincidem. */
function phonesMatch(a: string, b: string): boolean {
  if (!a || !b) return false;
  if (a === b) return true;
  const tailA = a.slice(-8);
  const tailB = b.slice(-8);
  return tailA.length === 8 && tailA === tailB;
}

/**
 * Casa um telefone (de uma conversa do WhatsApp) com um lead existente.
 * Compara por telefone normalizado, com fallback nos últimos 8 dígitos
 * (cobre divergências de DDI / nono dígito). Retorna o lead_id ou null.
 *
 * Recebe o client já criado (admin no webhook, server na action) para
 * respeitar o contexto de RLS de quem chama.
 */
export async function mapMessageToLead(
  supabase: DB,
  phone?: string | null,
): Promise<string | null> {
  const target = normalizePhone(phone);
  if (!target) return null;

  // Busca enxuta: leads com telefone preenchido. RLS escopa quando aplicável.
  const { data, error } = await supabase
    .from("leads")
    .select("id, phone")
    .not("phone", "is", null);

  if (error || !data) return null;

  for (const lead of data) {
    if (phonesMatch(target, normalizePhone(lead.phone))) {
      return lead.id;
    }
  }
  return null;
}

export type SendMessageInput = {
  to: string;
  body: string;
};

export type SendMessageResult = {
  ok: boolean;
  externalMessageId: string | null;
  mocked: boolean;
  error?: string;
};

/**
 * Envia uma mensagem de texto via ChatApp REST.
 * Em modo mock NÃO faz fetch: devolve um id fake e `mocked: true`.
 */
export async function sendMessage({
  to,
  body,
}: SendMessageInput): Promise<SendMessageResult> {
  const phone = normalizePhone(to);
  if (!phone) {
    return { ok: false, externalMessageId: null, mocked: !isLive(), error: "Telefone inválido." };
  }
  if (!body.trim()) {
    return { ok: false, externalMessageId: null, mocked: !isLive(), error: "Mensagem vazia." };
  }

  // ── MOCK ──────────────────────────────────────────────────────────────
  if (!isLive()) {
    return {
      ok: true,
      externalMessageId: `mock_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      mocked: true,
    };
  }

  // ── LIVE ──────────────────────────────────────────────────────────────
  if (!API_URL || !API_TOKEN || !LICENSE_ID) {
    return {
      ok: false,
      externalMessageId: null,
      mocked: false,
      error: "Credenciais ChatApp ausentes (CHATAPP_API_URL/TOKEN/LICENSE_ID).",
    };
  }

  try {
    // Contrato aproximado da doc ChatApp (Messages). Validar ao ir live.
    const res = await fetch(`${API_URL.replace(/\/$/, "")}/licenses/${LICENSE_ID}/messages`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${API_TOKEN}`,
      },
      body: JSON.stringify({
        chatId: `${phone}@c.us`,
        type: "text",
        text: body,
      }),
    });

    if (!res.ok) {
      const detail = await res.text().catch(() => "");
      return {
        ok: false,
        externalMessageId: null,
        mocked: false,
        error: `ChatApp respondeu ${res.status}: ${detail.slice(0, 200)}`,
      };
    }

    const json = (await res.json().catch(() => ({}))) as {
      id?: string;
      messageId?: string;
      data?: { id?: string };
    };
    const id = json.id ?? json.messageId ?? json.data?.id ?? null;
    return { ok: true, externalMessageId: id, mocked: false };
  } catch (err) {
    return {
      ok: false,
      externalMessageId: null,
      mocked: false,
      error: err instanceof Error ? err.message : "Falha de rede ao chamar ChatApp.",
    };
  }
}
