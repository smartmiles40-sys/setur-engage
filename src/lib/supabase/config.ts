/**
 * Config do Supabase com fallback. Sem `.env.local` o app NÃO deve dar 500 —
 * degrada para "não configurado" e mostra a tela de login.
 */
const FALLBACK_URL = "http://127.0.0.1:54321";
const FALLBACK_ANON = "anon-key-not-configured";

export const SUPABASE_URL =
  process.env.NEXT_PUBLIC_SUPABASE_URL || FALLBACK_URL;
export const SUPABASE_ANON_KEY =
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || FALLBACK_ANON;

/** true quando as variáveis reais do Supabase estão presentes. */
export const isSupabaseConfigured = Boolean(
  process.env.NEXT_PUBLIC_SUPABASE_URL &&
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
);
