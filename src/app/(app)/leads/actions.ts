"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { requireProfile } from "@/lib/auth";
import type { LeadStatus } from "@/lib/database.types";

export type LeadFormState = { error: string } | null;

/**
 * Move um lead para outro stage e registra uma activity 'stage_change'.
 * Chamado pelo Kanban (drag-drop) — recebe o estado anterior para o payload.
 */
export async function moveLeadStage(
  leadId: string,
  toStageId: string,
  fromStageId: string | null,
): Promise<{ ok: boolean; error?: string }> {
  const profile = await requireProfile();
  const supabase = await createClient();

  if (!leadId || !toStageId) {
    return { ok: false, error: "Parâmetros inválidos." };
  }
  if (fromStageId === toStageId) return { ok: true };

  // Nomes dos stages para o payload legível na timeline.
  const { data: stages } = await supabase
    .from("stages")
    .select("id, name, is_won, is_lost")
    .in("id", [toStageId, ...(fromStageId ? [fromStageId] : [])]);

  const toStage = stages?.find((s) => s.id === toStageId);
  const fromStage = stages?.find((s) => s.id === fromStageId);

  // Reflete status do lead quando cai em coluna won/lost.
  const patch: { stage_id: string; status?: LeadStatus } = {
    stage_id: toStageId,
  };
  if (toStage?.is_won) patch.status = "ganho";
  else if (toStage?.is_lost) patch.status = "perdido";
  else patch.status = "ativo";

  const { error: updErr } = await supabase
    .from("leads")
    .update(patch)
    .eq("id", leadId);

  if (updErr) return { ok: false, error: "Não foi possível mover o lead." };

  await supabase.from("activities").insert({
    lead_id: leadId,
    user_id: profile.id,
    type: "stage_change",
    outcome: `${fromStage?.name ?? "—"} → ${toStage?.name ?? "—"}`,
    payload: {
      from_stage_id: fromStageId,
      from_stage_name: fromStage?.name ?? null,
      to_stage_id: toStageId,
      to_stage_name: toStage?.name ?? null,
    },
  });

  revalidatePath("/leads");
  revalidatePath(`/leads/${leadId}`);
  return { ok: true };
}

function emptyToNull(v: FormDataEntryValue | null): string | null {
  const s = String(v ?? "").trim();
  return s.length ? s : null;
}

/**
 * Cria ou edita um lead. Se `formData.id` existir → update; senão → insert.
 * owner_id: usuário atual por padrão; gestor pode escolher outro dono.
 */
export async function saveLead(
  _prev: LeadFormState,
  formData: FormData,
): Promise<LeadFormState> {
  const profile = await requireProfile();
  const supabase = await createClient();

  const id = emptyToNull(formData.get("id"));
  const name = emptyToNull(formData.get("name"));
  if (!name) return { error: "Informe o nome do lead." };

  const company = emptyToNull(formData.get("company"));
  const phone = emptyToNull(formData.get("phone"));
  const email = emptyToNull(formData.get("email"));
  const source = emptyToNull(formData.get("source"));
  const stageId = emptyToNull(formData.get("stage_id"));

  // Dono: gestor pode escolher; SDR sempre é dono dos seus.
  let ownerId = profile.id;
  if (profile.role === "gestor") {
    ownerId = emptyToNull(formData.get("owner_id")) ?? profile.id;
  }

  // pipeline do stage escolhido (para manter consistência).
  let pipelineId: string | null = null;
  if (stageId) {
    const { data: st } = await supabase
      .from("stages")
      .select("pipeline_id")
      .eq("id", stageId)
      .maybeSingle();
    pipelineId = st?.pipeline_id ?? null;
  }

  if (id) {
    const { error } = await supabase
      .from("leads")
      .update({
        name,
        company,
        phone,
        email,
        source,
        stage_id: stageId,
        owner_id: ownerId,
        ...(pipelineId ? { pipeline_id: pipelineId } : {}),
      })
      .eq("id", id);
    if (error) return { error: "Não foi possível salvar as alterações." };

    revalidatePath("/leads");
    revalidatePath(`/leads/${id}`);
    redirect(`/leads/${id}`);
  } else {
    const { data, error } = await supabase
      .from("leads")
      .insert({
        name,
        company,
        phone,
        email,
        source,
        stage_id: stageId,
        owner_id: ownerId,
        status: "ativo",
        ...(pipelineId ? { pipeline_id: pipelineId } : {}),
      })
      .select("id")
      .single();

    if (error || !data) return { error: "Não foi possível criar o lead." };

    revalidatePath("/leads");
    redirect(`/leads/${data.id}`);
  }
}
