/**
 * Webhook de telefonia (Telnyx) — eventos de status e gravação.
 *
 * Fluxo (SPEC §5.1):
 *   placeCall → Telnyx liga → eventos de status chegam aqui →
 *   atualizamos/inserimos em `calls` (duration_seconds, recording_url,
 *   disposition). A gravação vira <audio> na timeline do lead.
 *
 * Usa SERVICE ROLE (createAdminClient): o webhook não tem sessão de usuário,
 * então ignora RLS. Autenticação é pela ASSINATURA do provedor
 * (verifySignature) — no modo mock isso é aceito sem validar.
 *
 * O proxy (src/proxy.ts) já isenta /api/telnyx da checagem de sessão.
 */

import { NextResponse, type NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getProvider } from "@/lib/telephony";
import type { NormalizedCallEvent } from "@/lib/telephony";

// Webhook nunca é cacheado e sempre roda em request-time.
export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  const provider = getProvider();

  // Lê o corpo cru (necessário para validar a assinatura byte-a-byte).
  const rawBody = await request.text();

  const headers: Record<string, string> = {};
  request.headers.forEach((value, key) => {
    headers[key.toLowerCase()] = value;
  });

  if (!provider.verifySignature(rawBody, headers)) {
    return NextResponse.json(
      { ok: false, error: "invalid signature" },
      { status: 401 },
    );
  }

  let body: unknown;
  try {
    body = rawBody.length ? JSON.parse(rawBody) : {};
  } catch {
    return NextResponse.json(
      { ok: false, error: "invalid json" },
      { status: 400 },
    );
  }

  const event = provider.parseWebhook(body);
  if (!event) {
    // Evento não-relevante (ex.: call.bridged) — ACK para a Telnyx não reenviar.
    return NextResponse.json({ ok: true, ignored: true });
  }

  try {
    await persistEvent(event);
  } catch (err) {
    console.error("[telnyx/webhook] persist falhou:", err);
    return NextResponse.json(
      { ok: false, error: "persist failed" },
      { status: 500 },
    );
  }

  return NextResponse.json({ ok: true });
}

/** Upsert do evento normalizado na tabela `calls` por provider_call_id. */
async function persistEvent(event: NormalizedCallEvent): Promise<void> {
  const supabase = createAdminClient();

  // Procura a chamada já registrada (criada no placeCall ou em evento anterior).
  const { data: existing } = await supabase
    .from("calls")
    .select("id, duration_seconds, recording_url, disposition")
    .eq("provider", event.provider)
    .eq("provider_call_id", event.callId)
    .maybeSingle();

  // Monta o patch só com o que o evento traz (não sobrescreve com nulos).
  const patch: {
    duration_seconds?: number;
    recording_url?: string;
    disposition?: NormalizedCallEvent["disposition"];
    started_at?: string;
  } = {};
  if (typeof event.durationSeconds === "number") {
    patch.duration_seconds = event.durationSeconds;
  }
  if (event.recordingUrl) patch.recording_url = event.recordingUrl;
  if (event.disposition) patch.disposition = event.disposition;
  if (event.startedAt) patch.started_at = event.startedAt;

  if (existing) {
    if (Object.keys(patch).length === 0) return; // nada a atualizar
    await supabase.from("calls").update(patch).eq("id", existing.id);
    return;
  }

  // Não existe ainda (ex.: chamada iniciada fora do app) → insere.
  await supabase.from("calls").insert({
    provider: event.provider,
    provider_call_id: event.callId,
    lead_id: event.leadId ?? null,
    user_id: event.userId ?? null,
    direction: event.direction ?? "outbound",
    duration_seconds: patch.duration_seconds ?? 0,
    recording_url: patch.recording_url ?? null,
    disposition: patch.disposition ?? null,
    started_at: patch.started_at ?? new Date().toISOString(),
  });
}
