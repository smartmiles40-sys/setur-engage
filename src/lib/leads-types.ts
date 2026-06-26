import type { Lead, Stage, Profile } from "@/lib/database.types";

/**
 * Tipos e constantes de leads que são SEGUROS para Client Components.
 * Não importa nada server-only (sem `next/headers`). As funções de dados
 * que tocam o Supabase ficam em `@/lib/leads` (server).
 */

/** Lead com dono resolvido (join em profiles) — usado nas listagens. */
export type LeadWithOwner = Lead & {
  owner: Pick<Profile, "id" | "full_name" | "avatar_url"> | null;
};

/** Stage enxuto para colunas/selects. */
export type StageLite = Pick<
  Stage,
  "id" | "name" | "position" | "color" | "is_won" | "is_lost"
>;

/** Dono enxuto para filtro de gestor / atribuição. */
export type OwnerLite = Pick<Profile, "id" | "full_name" | "avatar_url">;

/** Cor de fallback para um stage sem cor definida. */
export const STAGE_FALLBACK_COLOR = "#7c3aed";
