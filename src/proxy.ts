import { type NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/middleware";

/**
 * Next 16: o antigo `middleware.ts` foi renomeado para `proxy.ts`
 * (runtime Node, não-edge). Aqui renovamos a sessão e protegemos rotas.
 *
 * Nota de segurança (doc Next 16): o proxy NÃO substitui checagem de
 * autorização dentro de Server Actions/Route Handlers. A RLS do Supabase
 * é a última linha de defesa — sempre ativa.
 */
export async function proxy(request: NextRequest) {
  return await updateSession(request);
}

export const config = {
  matcher: [
    /*
     * Roda em tudo, EXCETO:
     * - _next/static, _next/image (assets)
     * - favicon e imagens
     * - rotas de webhook (/api/telnyx, /api/chatapp, /api/bitrix) — autenticadas por assinatura própria
     */
    "/((?!_next/static|_next/image|favicon.ico|api/telnyx|api/chatapp|api/bitrix|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
