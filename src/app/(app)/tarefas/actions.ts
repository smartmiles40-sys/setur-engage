"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireProfile } from "@/lib/auth";

export type TaskActionResult = { ok: true } | { ok: false; error: string };

/**
 * Conclui uma tarefa: status='concluida', completed_at=now()
 * e grava uma activity do tipo 'task' na timeline do lead.
 * RLS garante que o usuário só conclui o que pode acessar.
 */
export async function completeTask(taskId: string): Promise<TaskActionResult> {
  if (!taskId) return { ok: false, error: "Tarefa inválida." };

  const profile = await requireProfile();
  const supabase = await createClient();

  // Busca a tarefa (RLS escopa) para registrar a activity no lead certo.
  const { data: task, error: fetchErr } = await supabase
    .from("tasks")
    .select("id, lead_id, title, channel, status")
    .eq("id", taskId)
    .single();

  if (fetchErr || !task) {
    return { ok: false, error: "Tarefa não encontrada." };
  }
  if (task.status !== "pendente") {
    return { ok: false, error: "Esta tarefa já foi finalizada." };
  }

  const completedAt = new Date().toISOString();

  const { error: updErr } = await supabase
    .from("tasks")
    .update({ status: "concluida", completed_at: completedAt })
    .eq("id", taskId)
    .eq("status", "pendente"); // guarda contra dupla conclusão

  if (updErr) {
    return { ok: false, error: "Não foi possível concluir a tarefa." };
  }

  // Grava na timeline do lead.
  await supabase.from("activities").insert({
    lead_id: task.lead_id,
    user_id: profile.id,
    type: "task",
    outcome: `Tarefa concluída: ${task.title}`,
    payload: { task_id: task.id, channel: task.channel },
  });

  revalidatePath("/tarefas");
  revalidatePath(`/leads/${task.lead_id}`);
  return { ok: true };
}
