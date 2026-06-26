import { createClient } from "@/lib/supabase/server";
import type { Lead } from "@/lib/database.types";
import type {
  LeadWithOwner,
  StageLite,
  OwnerLite,
} from "@/lib/leads-types";

// Re-exporta os tipos/const client-safe para quem já importava de "@/lib/leads".
export {
  STAGE_FALLBACK_COLOR,
  type LeadWithOwner,
  type StageLite,
  type OwnerLite,
} from "@/lib/leads-types";

/**
 * Carrega o pipeline padrão (stages ordenados) + leads (com dono) + donos.
 * RLS escopa os leads automaticamente (SDR só vê os seus).
 * Tolerante a banco ainda não configurado: devolve arrays vazios.
 */
export async function getProspeccaoData(): Promise<{
  stages: StageLite[];
  leads: LeadWithOwner[];
  owners: OwnerLite[];
}> {
  const supabase = await createClient();

  try {
    // Pipeline padrão (fallback: primeiro pipeline existente).
    const { data: pipeline } = await supabase
      .from("pipelines")
      .select("id")
      .order("is_default", { ascending: false })
      .limit(1)
      .maybeSingle();

    const pipelineId = pipeline?.id ?? null;

    const stagesQuery = supabase
      .from("stages")
      .select("id, name, position, color, is_won, is_lost")
      .order("position", { ascending: true });
    if (pipelineId) stagesQuery.eq("pipeline_id", pipelineId);

    const [stagesRes, leadsRes, ownersRes] = await Promise.all([
      stagesQuery,
      supabase
        .from("leads")
        .select(
          "*, owner:profiles(id, full_name, avatar_url)",
        )
        .order("updated_at", { ascending: false }),
      supabase
        .from("profiles")
        .select("id, full_name, avatar_url")
        .eq("active", true)
        .order("full_name", { ascending: true }),
    ]);

    return {
      stages: (stagesRes.data ?? []) as StageLite[],
      leads: (leadsRes.data ?? []) as unknown as LeadWithOwner[],
      owners: (ownersRes.data ?? []) as OwnerLite[],
    };
  } catch {
    return { stages: [], leads: [], owners: [] };
  }
}

/** Stages do pipeline padrão — para selects do formulário de lead. */
export async function getStages(): Promise<StageLite[]> {
  const supabase = await createClient();
  try {
    const { data: pipeline } = await supabase
      .from("pipelines")
      .select("id")
      .order("is_default", { ascending: false })
      .limit(1)
      .maybeSingle();

    const query = supabase
      .from("stages")
      .select("id, name, position, color, is_won, is_lost")
      .order("position", { ascending: true });
    if (pipeline?.id) query.eq("pipeline_id", pipeline.id);

    const { data } = await query;
    return (data ?? []) as StageLite[];
  } catch {
    return [];
  }
}

/** Lista de SDRs/gestores ativos — para o gestor escolher o dono. */
export async function getOwners(): Promise<OwnerLite[]> {
  const supabase = await createClient();
  try {
    const { data } = await supabase
      .from("profiles")
      .select("id, full_name, avatar_url")
      .eq("active", true)
      .order("full_name", { ascending: true });
    return (data ?? []) as OwnerLite[];
  } catch {
    return [];
  }
}

/** Detalhe de um lead (com dono e stage resolvidos). */
export async function getLeadDetail(id: string): Promise<
  | (Lead & {
      owner: OwnerLite | null;
      stage: StageLite | null;
    })
  | null
> {
  const supabase = await createClient();
  try {
    const { data } = await supabase
      .from("leads")
      .select(
        "*, owner:profiles(id, full_name, avatar_url), stage:stages(id, name, position, color, is_won, is_lost)",
      )
      .eq("id", id)
      .maybeSingle();
    return (data as unknown as
      | (Lead & { owner: OwnerLite | null; stage: StageLite | null })
      | null) ?? null;
  } catch {
    return null;
  }
}
