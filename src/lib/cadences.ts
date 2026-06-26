"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireProfile, requireGestor } from "@/lib/auth";
import type {
  Cadence,
  CadenceStep,
  CadenceChannel,
} from "@/lib/database.types";

// ─────────────────────────────────────────────────────────────
// Tipos auxiliares
// ─────────────────────────────────────────────────────────────
export type CadenceWithStats = Cadence & {
  steps: number;
  active_enrollments: number;
};

export type CadenceWithSteps = Cadence & {
  cadence_steps: CadenceStep[];
};

export type ActionResult = { ok: true } | { ok: false; error: string };

const VALID_CHANNELS: CadenceChannel[] = ["call", "whatsapp", "task"];

/** Soma `days` (inteiro) a uma data, retornando ISO. Base = hoje 00:00 local. */
function dueDateFromOffset(days: number, from?: Date): string {
  const base = from ? new Date(from) : new Date();
  base.setHours(9, 0, 0, 0); // tarefas vencem às 9h do dia-alvo
  base.setDate(base.getDate() + Math.max(0, days));
  return base.toISOString();
}

// ─────────────────────────────────────────────────────────────
// LEITURA (helpers reutilizáveis — usados nos Server Components)
// ─────────────────────────────────────────────────────────────

/** Lista cadências com contagem de passos e inscrições ativas. */
export async function listCadences(): Promise<CadenceWithStats[]> {
  const supabase = await createClient();
  try {
    const { data } = await supabase
      .from("cadences")
      .select(
        "*, cadence_steps(count), cadence_enrollments(count)",
      )
      .order("created_at", { ascending: false });

    return (data ?? []).map((c) => {
      const row = c as unknown as Cadence & {
        cadence_steps: { count: number }[];
        cadence_enrollments: { count: number }[];
      };
      return {
        ...row,
        steps: row.cadence_steps?.[0]?.count ?? 0,
        active_enrollments: row.cadence_enrollments?.[0]?.count ?? 0,
      };
    });
  } catch {
    return [];
  }
}

/** Busca uma cadência com seus passos ordenados por position. */
export async function getCadenceWithSteps(
  id: string,
): Promise<CadenceWithSteps | null> {
  const supabase = await createClient();
  try {
    const { data } = await supabase
      .from("cadences")
      .select("*, cadence_steps(*)")
      .eq("id", id)
      .single();
    if (!data) return null;
    const row = data as unknown as CadenceWithSteps;
    row.cadence_steps = (row.cadence_steps ?? []).sort(
      (a, b) => a.position - b.position,
    );
    return row;
  } catch {
    return null;
  }
}

// ─────────────────────────────────────────────────────────────
// AÇÃO REUTILIZÁVEL — inscrever lead em cadência
// ─────────────────────────────────────────────────────────────

/**
 * Inscreve um lead numa cadência.
 * Cria `cadence_enrollments` com current_step=0 e
 * next_due_at = hoje + day_offset do passo 0.
 * Reutilizável a partir do detalhe do lead (Épico 2) e da lista de cadências.
 */
export async function enrollLeadInCadence(
  leadId: string,
  cadenceId: string,
): Promise<ActionResult> {
  if (!leadId || !cadenceId) {
    return { ok: false, error: "Lead e cadência são obrigatórios." };
  }

  const profile = await requireProfile();
  const supabase = await createClient();

  // Passo 0 define o primeiro vencimento.
  const { data: firstStep } = await supabase
    .from("cadence_steps")
    .select("day_offset")
    .eq("cadence_id", cadenceId)
    .order("position", { ascending: true })
    .limit(1)
    .maybeSingle();

  if (!firstStep) {
    return { ok: false, error: "Esta cadência não tem passos configurados." };
  }

  const nextDue = dueDateFromOffset(firstStep.day_offset ?? 0);

  const { error } = await supabase.from("cadence_enrollments").insert({
    lead_id: leadId,
    cadence_id: cadenceId,
    current_step: 0,
    status: "ativa",
    next_due_at: nextDue,
    enrolled_by: profile.id,
  });

  if (error) {
    // Conflito de unique (lead_id, cadence_id) = já inscrito.
    if (error.code === "23505") {
      return { ok: false, error: "Este lead já está inscrito nesta cadência." };
    }
    return { ok: false, error: "Não foi possível inscrever o lead." };
  }

  revalidatePath("/cadencias");
  revalidatePath(`/leads/${leadId}`);
  return { ok: true };
}

// ─────────────────────────────────────────────────────────────
// CRUD de cadências (apenas Gestor — RLS já força)
// ─────────────────────────────────────────────────────────────

type StepInput = {
  day_offset: number;
  channel: CadenceChannel;
  template: string | null;
  position: number;
};

function parseSteps(raw: string): StepInput[] {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return [];
  }
  if (!Array.isArray(parsed)) return [];
  return parsed
    .map((s, i): StepInput | null => {
      const obj = s as Record<string, unknown>;
      const channel = String(obj.channel) as CadenceChannel;
      if (!VALID_CHANNELS.includes(channel)) return null;
      const day = Number(obj.day_offset);
      const template =
        typeof obj.template === "string" && obj.template.trim()
          ? String(obj.template).trim()
          : null;
      return {
        day_offset: Number.isFinite(day) ? Math.max(0, Math.trunc(day)) : 0,
        channel,
        template,
        position: i,
      };
    })
    .filter((s): s is StepInput => s !== null);
}

/** Cria cadência + passos. Redireciona para o builder. */
export async function createCadence(formData: FormData): Promise<ActionResult> {
  const profile = await requireGestor();
  const supabase = await createClient();

  const name = String(formData.get("name") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim() || null;
  const active = formData.get("active") === "on";
  const steps = parseSteps(String(formData.get("steps") ?? "[]"));

  if (!name) return { ok: false, error: "Dê um nome à cadência." };

  const { data: cadence, error } = await supabase
    .from("cadences")
    .insert({ name, description, active, created_by: profile.id })
    .select("id")
    .single();

  if (error || !cadence) {
    return { ok: false, error: "Não foi possível criar a cadência." };
  }

  if (steps.length > 0) {
    const { error: stepsError } = await supabase.from("cadence_steps").insert(
      steps.map((s) => ({ ...s, cadence_id: cadence.id })),
    );
    if (stepsError) {
      return { ok: false, error: "Cadência criada, mas falhou ao salvar os passos." };
    }
  }

  revalidatePath("/cadencias");
  return { ok: true };
}

/** Atualiza cadência: substitui passos (delete-all + re-insert) e revalida. */
export async function updateCadence(
  cadenceId: string,
  formData: FormData,
): Promise<ActionResult> {
  await requireGestor();
  const supabase = await createClient();

  const name = String(formData.get("name") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim() || null;
  const active = formData.get("active") === "on";
  const steps = parseSteps(String(formData.get("steps") ?? "[]"));

  if (!cadenceId) return { ok: false, error: "Cadência inválida." };
  if (!name) return { ok: false, error: "Dê um nome à cadência." };

  const { error: updErr } = await supabase
    .from("cadences")
    .update({ name, description, active })
    .eq("id", cadenceId);

  if (updErr) return { ok: false, error: "Não foi possível salvar a cadência." };

  // Substitui passos: remove os atuais e re-insere na ordem nova.
  const { error: delErr } = await supabase
    .from("cadence_steps")
    .delete()
    .eq("cadence_id", cadenceId);
  if (delErr) return { ok: false, error: "Falha ao atualizar os passos." };

  if (steps.length > 0) {
    const { error: insErr } = await supabase
      .from("cadence_steps")
      .insert(steps.map((s) => ({ ...s, cadence_id: cadenceId })));
    if (insErr) return { ok: false, error: "Falha ao salvar os passos." };
  }

  revalidatePath("/cadencias");
  revalidatePath(`/cadencias/${cadenceId}`);
  return { ok: true };
}

/** Liga/desliga a cadência. */
export async function toggleCadenceActive(
  cadenceId: string,
  active: boolean,
): Promise<ActionResult> {
  await requireGestor();
  const supabase = await createClient();
  const { error } = await supabase
    .from("cadences")
    .update({ active })
    .eq("id", cadenceId);
  if (error) return { ok: false, error: "Não foi possível atualizar." };
  revalidatePath("/cadencias");
  revalidatePath(`/cadencias/${cadenceId}`);
  return { ok: true };
}

/** Remove a cadência (cascade leva passos e inscrições). */
export async function deleteCadence(
  cadenceId: string,
): Promise<ActionResult> {
  await requireGestor();
  const supabase = await createClient();
  const { error } = await supabase
    .from("cadences")
    .delete()
    .eq("id", cadenceId);
  if (error) return { ok: false, error: "Não foi possível excluir a cadência." };
  revalidatePath("/cadencias");
  return { ok: true };
}
