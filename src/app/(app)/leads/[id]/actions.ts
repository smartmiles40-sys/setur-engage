"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireProfile } from "@/lib/auth";
import type { TaskChannel } from "@/lib/database.types";

export type QuickActionState = { ok?: boolean; error?: string } | null;

/** Registra uma nota (activity type 'note') na timeline do lead. */
export async function addNote(
  leadId: string,
  _prev: QuickActionState,
  formData: FormData,
): Promise<QuickActionState> {
  const profile = await requireProfile();
  const supabase = await createClient();

  const note = String(formData.get("note") ?? "").trim();
  if (!note) return { error: "Escreva algo na nota." };

  const { error } = await supabase.from("activities").insert({
    lead_id: leadId,
    user_id: profile.id,
    type: "note",
    payload: { note },
  });
  if (error) return { error: "Não foi possível salvar a nota." };

  revalidatePath(`/leads/${leadId}`);
  return { ok: true };
}

/**
 * Cria uma tarefa (tasks) + activity 'task' na timeline.
 * Atualiza next_action_at do lead se a tarefa tiver vencimento.
 */
export async function addTask(
  leadId: string,
  _prev: QuickActionState,
  formData: FormData,
): Promise<QuickActionState> {
  const profile = await requireProfile();
  const supabase = await createClient();

  const title = String(formData.get("title") ?? "").trim();
  if (!title) return { error: "Informe o título da tarefa." };

  const channel = String(formData.get("channel") ?? "task") as TaskChannel;
  const dueRaw = String(formData.get("due_at") ?? "").trim();
  const dueAt = dueRaw ? new Date(dueRaw).toISOString() : null;

  const { error } = await supabase.from("tasks").insert({
    lead_id: leadId,
    assignee_id: profile.id,
    channel,
    title,
    due_at: dueAt,
    status: "pendente",
  });
  if (error) return { error: "Não foi possível criar a tarefa." };

  await supabase.from("activities").insert({
    lead_id: leadId,
    user_id: profile.id,
    type: "task",
    outcome: title,
    payload: { channel, due_at: dueAt },
  });

  // Próxima ação do lead = vencimento desta tarefa (se houver).
  if (dueAt) {
    await supabase
      .from("leads")
      .update({ next_action_at: dueAt })
      .eq("id", leadId);
  }

  revalidatePath(`/leads/${leadId}`);
  return { ok: true };
}

/**
 * Placeholder de ligação/WhatsApp: registra apenas uma activity.
 * A integração real (Telnyx / ChatApp) é de outro agente/Épico.
 */
export async function logQuickActivity(
  leadId: string,
  type: "call" | "whatsapp",
): Promise<QuickActionState> {
  const profile = await requireProfile();
  const supabase = await createClient();

  const { error } = await supabase.from("activities").insert({
    lead_id: leadId,
    user_id: profile.id,
    type,
    outcome:
      type === "call"
        ? "Ligação registrada (manual)"
        : "WhatsApp registrado (manual)",
    payload: { placeholder: true },
  });
  if (error) return { error: "Não foi possível registrar." };

  revalidatePath(`/leads/${leadId}`);
  return { ok: true };
}
