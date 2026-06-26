"use server";

import { revalidatePath } from "next/cache";
import { requireProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { sendMessage } from "@/lib/whatsapp/chatapp";

export type SendState = { ok: boolean; error?: string } | null;

/**
 * Envia uma mensagem de WhatsApp para o lead via ChatApp e grava em
 * `wa_messages` (+ activity 'whatsapp' na timeline). Em modo mock o envio é
 * simulado mas a mensagem é persistida normalmente, deixando o fluxo navegável.
 */
export async function sendWhatsappMessage(
  _prev: SendState,
  formData: FormData,
): Promise<SendState> {
  const profile = await requireProfile();
  const leadId = String(formData.get("leadId") ?? "");
  const body = String(formData.get("body") ?? "").trim();

  if (!leadId) return { ok: false, error: "Lead não informado." };
  if (!body) return { ok: false, error: "Digite uma mensagem." };

  const supabase = await createClient();

  // Busca o telefone do lead (RLS garante que o SDR só envia pros seus).
  const { data: lead, error: leadErr } = await supabase
    .from("leads")
    .select("id, phone")
    .eq("id", leadId)
    .single();

  if (leadErr || !lead) return { ok: false, error: "Lead não encontrado." };
  if (!lead.phone) return { ok: false, error: "Lead sem telefone cadastrado." };

  const result = await sendMessage({ to: lead.phone, body });
  if (!result.ok) {
    return { ok: false, error: result.error ?? "Falha ao enviar." };
  }

  const { error: insErr } = await supabase.from("wa_messages").insert({
    lead_id: lead.id,
    direction: "outbound",
    body,
    external_message_id: result.externalMessageId,
    status: result.mocked ? "mock" : "sent",
  });
  if (insErr) return { ok: false, error: insErr.message };

  await supabase.from("activities").insert({
    lead_id: lead.id,
    user_id: profile.id,
    type: "whatsapp",
    outcome: "Mensagem enviada",
    payload: {
      direction: "outbound",
      body,
      external_message_id: result.externalMessageId,
      mocked: result.mocked,
      provider: "chatapp",
    },
  });

  revalidatePath("/whatsapp");
  return { ok: true };
}
