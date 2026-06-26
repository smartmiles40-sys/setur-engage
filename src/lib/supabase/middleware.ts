import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import type { Database } from "@/lib/database.types";
import {
  SUPABASE_URL,
  SUPABASE_ANON_KEY,
  isSupabaseConfigured,
} from "@/lib/supabase/config";

/** Rotas públicas (sem sessão). */
const PUBLIC_PATHS = ["/login", "/auth"];

/**
 * Renova a sessão do Supabase a cada request e redireciona não-autenticados
 * para /login. Chamado pelo `proxy.ts` (Next 16 — runtime Node).
 */
export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request });

  // Dev: atalho "pular login" — não redireciona quando o cookie está setado.
  if (
    process.env.NODE_ENV !== "production" &&
    request.cookies.get("dev_skip_auth")?.value === "1"
  ) {
    return supabaseResponse;
  }

  // Sem Supabase configurado, não tenta autenticar — deixa o app abrir
  // (as páginas mostram estados vazios e o login orienta o setup).
  if (!isSupabaseConfigured) return supabaseResponse;

  const supabase = createServerClient<Database>(
    SUPABASE_URL,
    SUPABASE_ANON_KEY,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value),
          );
          supabaseResponse = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options),
          );
        },
      },
    },
  );

  // IMPORTANTE: getUser() valida o token no servidor (não confiar em getSession()).
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const path = request.nextUrl.pathname;
  const isPublic = PUBLIC_PATHS.some((p) => path.startsWith(p));

  if (!user && !isPublic) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.searchParams.set("next", path);
    return NextResponse.redirect(url);
  }

  // Já logado tentando acessar /login → manda pro app.
  if (user && path === "/login") {
    const url = request.nextUrl.clone();
    url.pathname = "/";
    url.search = "";
    return NextResponse.redirect(url);
  }

  return supabaseResponse;
}
