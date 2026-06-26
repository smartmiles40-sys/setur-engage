import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import type { Profile } from "@/lib/database.types";

/** Cookie do atalho "pular login" (somente desenvolvimento). */
export const DEV_SKIP_COOKIE = "dev_skip_auth";

/** true quando o atalho de dev está disponível (nunca em produção). */
export const devSkipEnabled = process.env.NODE_ENV !== "production";

/** Perfil "fake" usado quando o login é pulado em desenvolvimento. */
const DEV_MOCK_PROFILE: Profile = {
  id: "00000000-0000-0000-0000-000000000000",
  full_name: "Dev Gestor",
  email: "dev@seturengage.com",
  role: "gestor",
  avatar_url: null,
  meta_mensal: 0,
  active: true,
  created_at: "2024-01-01T00:00:00.000Z",
};

/** Perfil do usuário logado (ou null). */
export async function getCurrentProfile(): Promise<Profile | null> {
  // Dev: atalho "pular login" — cookie setado na tela de login. Nunca em produção.
  if (devSkipEnabled) {
    const cookieStore = await cookies();
    if (cookieStore.get(DEV_SKIP_COOKIE)?.value === "1") {
      return DEV_MOCK_PROFILE;
    }
  }

  // Sem Supabase configurado, não há sessão possível — evita erro de runtime.
  if (!isSupabaseConfigured) return null;

  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return null;

    const { data } = await supabase
      .from("profiles")
      .select("*")
      .eq("id", user.id)
      .single();
    return data ?? null;
  } catch {
    return null;
  }
}

/** Exige login; redireciona para /login se não houver sessão. */
export async function requireProfile(): Promise<Profile> {
  const profile = await getCurrentProfile();
  if (!profile) redirect("/login");
  return profile;
}

/** Exige papel de gestor. */
export async function requireGestor(): Promise<Profile> {
  const profile = await requireProfile();
  if (profile.role !== "gestor") redirect("/");
  return profile;
}
