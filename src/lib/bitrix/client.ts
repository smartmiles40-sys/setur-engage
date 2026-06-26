/**
 * Bitrix24 REST client — wrapper de webhook de entrada (Épico 7).
 *
 * Modelo de integração: webhook REST de entrada do Bitrix (mesma família que as
 * LPs da agência já usam — crm.contact.add + crm.deal.add). A URL do webhook já
 * embute usuário + token, então o "método" é só anexado ao final:
 *
 *     {BITRIX_WEBHOOK_URL}/crm.deal.add.json
 *     └────────── ex: https://<portal>.bitrix24.com.br/rest/1/<token>/ ──────────┘
 *
 * Formato do corpo: o Bitrix REST aceita JSON (Content-Type application/json).
 * As LPs hoje mandam JSON via n8n; aqui falamos direto com o REST em JSON.
 *
 * ── MODO DRY-RUN ────────────────────────────────────────────────────────────
 * Enquanto `INTEGRATIONS_MODE !== "live"` OU não houver `BITRIX_WEBHOOK_URL`,
 * NÃO há fetch real: `callMethod` apenas loga o que enviaria e devolve um id
 * fake determinístico. Isso deixa o build verde e o fluxo de sync navegável
 * (cria lead → empurraria pro Bitrix) sem precisar da URL do Bruno.
 *
 * ── O QUE FALTA PARA IR LIVE ────────────────────────────────────────────────
 * 1. BITRIX_WEBHOOK_URL  = URL do webhook de entrada (Bitrix → Configurações →
 *    Desenvolvedores → Outro → Webhook de entrada; copiar a URL com o token).
 * 2. INTEGRATIONS_MODE=live  (destrava o fetch real).
 * 3. Conferir os IDs de pipeline/estágio reais (CATEGORY_ID / STAGE_ID) e o
 *    SOURCE_ID no portal e ajustar o mapeamento em sync.ts.
 *
 * Nada aqui importa cliente de browser; é seguro no servidor
 * (Server Actions, Route Handlers, jobs/cron).
 */

/** Métodos REST do Bitrix que esta integração usa. */
export type BitrixMethod =
  | "crm.lead.add"
  | "crm.deal.add"
  | "crm.contact.add"
  | "crm.deal.update";

/** Parâmetros de uma chamada — espelham o shape `fields[...]` do Bitrix. */
export type BitrixParams = Record<string, unknown>;

export type BitrixResult<T = unknown> = {
  ok: boolean;
  /** ID retornado pelo Bitrix (real em live, fake em dry-run). */
  id: string | null;
  /** Resposta crua do Bitrix (`{ result, time }`) — null em dry-run. */
  raw: T | null;
  /** true quando a chamada foi simulada (dry-run). */
  dryRun: boolean;
  error?: string;
};

const WEBHOOK_URL = process.env.BITRIX_WEBHOOK_URL ?? "";

/** Só faz chamadas reais quando explicitamente em "live" E com URL configurada. */
export function isLive(): boolean {
  return process.env.INTEGRATIONS_MODE === "live" && Boolean(WEBHOOK_URL);
}

/** Monta a URL final do método a partir do webhook base (com ou sem barra). */
function methodUrl(method: BitrixMethod): string {
  return `${WEBHOOK_URL.replace(/\/+$/, "")}/${method}.json`;
}

/** Id fake determinístico-ish para dry-run (positivo, parecido com id Bitrix). */
function fakeId(method: BitrixMethod, params: BitrixParams): string {
  // Para *.update reaproveita o id que já veio nos params, se houver.
  const given = params.id ?? params.ID;
  if (typeof given === "string" || typeof given === "number") {
    return String(given);
  }
  const seed = `${method}:${JSON.stringify(params)}`;
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) % 1_000_000;
  }
  // Espaço alto pra não colidir com ids reais durante testes.
  return String(900_000 + hash);
}

/**
 * Chama um método do Bitrix REST.
 *
 * @example
 *   await callMethod("crm.deal.add", {
 *     fields: { TITLE: "Negócio X", CATEGORY_ID: 0, STAGE_ID: "NEW" },
 *   });
 *
 * Em dry-run loga o payload e devolve `{ ok: true, dryRun: true, id: <fake> }`.
 */
export async function callMethod<T = unknown>(
  method: BitrixMethod,
  params: BitrixParams = {},
): Promise<BitrixResult<T>> {
  // ── DRY-RUN ────────────────────────────────────────────────────────────
  if (!isLive()) {
    const id = fakeId(method, params);
    const reason = !WEBHOOK_URL
      ? "sem BITRIX_WEBHOOK_URL"
      : "INTEGRATIONS_MODE != live";
    // eslint-disable-next-line no-console
    console.info(
      `[bitrix:dry-run] (${reason}) ${method} →`,
      JSON.stringify(params),
      `→ id fake ${id}`,
    );
    return { ok: true, id, raw: null, dryRun: true };
  }

  // ── LIVE ───────────────────────────────────────────────────────────────
  try {
    const res = await fetch(methodUrl(method), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(params),
      // Webhooks REST não devem ser cacheados.
      cache: "no-store",
    });

    const json = (await res.json().catch(() => ({}))) as {
      result?: unknown;
      error?: string;
      error_description?: string;
    };

    if (!res.ok || json.error) {
      return {
        ok: false,
        id: null,
        raw: json as T,
        dryRun: false,
        error:
          json.error_description ??
          json.error ??
          `Bitrix respondeu ${res.status}`,
      };
    }

    // crm.*.add devolve `result: <id>`; crm.*.update devolve `result: true`.
    const result = json.result;
    const id =
      typeof result === "number" || typeof result === "string"
        ? String(result)
        : (params.id ?? params.ID) != null
          ? String(params.id ?? params.ID)
          : null;

    return { ok: true, id, raw: json as T, dryRun: false };
  } catch (err) {
    return {
      ok: false,
      id: null,
      raw: null,
      dryRun: false,
      error: err instanceof Error ? err.message : "Falha de rede ao chamar Bitrix.",
    };
  }
}
