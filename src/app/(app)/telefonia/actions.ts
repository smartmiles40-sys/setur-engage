"use server";

import { revalidatePath } from "next/cache";
import { requireProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { getProvider } from "@/lib/telephony";
import type {
  CallDisposition,
  PlacedCall,
  ProviderToken,
} from "@/lib/telephony";

const DISPOSITIONS: CallDisposition[] = [
  "atendeu",
  "caixa_postal",
  "nao_atendeu",
  "agendou",
  "sem_interesse",
  "callback",
  "numero_errado",
];

/**
 * Token efêmero para o softphone WebRTC autenticar no navegador.
 * No mock devolve um token fake; em live virá da Telnyx.
 */
export async function getSoftphoneToken(): Promise<ProviderToken> {
  const profile = await requireProfile();
  return getProvider().getToken({ userId: profile.id });
}

export type StartCallResult =
  | { ok: true; call: PlacedCall; mock: boolean }
  | { ok: false; error: string };

/**
 * Inicia uma chamada e cria o registro inicial em `calls`.
 * Retorna o provider_call_id para a UI fechar o ciclo com a disposição.
 */
export async function startCall(opts: {
  leadId?: string;
  phone: string;
}): Promise<StartCallResult> {
  const profile = await requireProfile();
  const provider = getProvider();

  const to = opts.phone.trim();
  if (!to) return { ok: false, error: "Número de destino vazio." };

  try {
    const call = await provider.placeCall({
      to,
      leadId: opts.leadId,
      userId: profile.id,
      record: true,
    });

    const supabase = await createClient();
    // RLS: user_id = auth.uid() — o SDR só cria as próprias chamadas.
    await supabase.from("calls").insert({
      lead_id: opts.leadId ?? null,
      user_id: profile.id,
      provider: call.provider,
      provider_call_id: call.callId,
      direction: call.direction,
      started_at: call.startedAt,
      duration_seconds: 0,
    });

    return { ok: true, call, mock: provider.isMock };
  } catch (err) {
    console.error("[telefonia/startCall]", err);
    return {
      ok: false,
      error:
        err instanceof Error ? err.message : "Falha ao iniciar a chamada.",
    };
  }
}

/** Encerra a chamada no provedor (no mock é no-op). */
export async function hangupCall(callId: string): Promise<void> {
  await requireProfile();
  try {
    await getProvider().endCall(callId);
  } catch (err) {
    console.error("[telefonia/hangupCall]", err);
  }
}

export type SaveDispositionInput = {
  /** provider_call_id devolvido por startCall. */
  providerCallId: string;
  leadId?: string;
  disposition: CallDisposition;
  durationSeconds: number;
  notes?: string;
};

export type SaveDispositionResult =
  | { ok: true }
  | { ok: false; error: string };

/**
 * Grava a disposição pós-chamada na tabela `calls` + cria uma `activity`
 * do tipo 'call' na timeline do lead (SPEC §5.1).
 */
export async function saveDisposition(
  input: SaveDispositionInput,
): Promise<SaveDispositionResult> {
  const profile = await requireProfile();

  if (!DISPOSITIONS.includes(input.disposition)) {
    return { ok: false, error: "Disposição inválida." };
  }

  const supabase = await createClient();
  const provider = getProvider();

  // 1) Atualiza a chamada (criada em startCall). Em mock o webhook não roda,
  //    então a duração e a disposição vêm da própria UI.
  const { data: updated, error: upErr } = await supabase
    .from("calls")
    .update({
      disposition: input.disposition,
      duration_seconds: Math.max(0, Math.round(input.durationSeconds)),
      notes: input.notes?.trim() || null,
    })
    .eq("provider", provider.name)
    .eq("provider_call_id", input.providerCallId)
    .select("id, lead_id")
    .maybeSingle();

  if (upErr) {
    console.error("[telefonia/saveDisposition] update", upErr);
    return { ok: false, error: "Falha ao salvar a chamada." };
  }

  const leadId = input.leadId ?? updated?.lead_id ?? null;

  // 2) Registra na timeline do lead como activity 'call'.
  if (leadId) {
    const { error: actErr } = await supabase.from("activities").insert({
      lead_id: leadId,
      user_id: profile.id,
      type: "call",
      outcome: input.disposition,
      payload: {
        provider_call_id: input.providerCallId,
        duration_seconds: Math.max(0, Math.round(input.durationSeconds)),
        notes: input.notes?.trim() || null,
        call_id: updated?.id ?? null,
      },
    });
    if (actErr) {
      console.error("[telefonia/saveDisposition] activity", actErr);
      // Não falha a operação inteira — a chamada já foi gravada.
    }
  }

  revalidatePath("/telefonia");
  return { ok: true };
}
