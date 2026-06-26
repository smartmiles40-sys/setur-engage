/**
 * Ponto de entrada da camada de telefonia.
 *
 * `getProvider()` devolve o adapter ativo. Hoje só existe o Telnyx (default
 * do SPEC §5.1), mas trocar de provedor BR (Zadarma/Total IP) é só adicionar
 * o adapter e mudar o switch abaixo — a UI e as Server Actions não mudam.
 */

import type { CallProvider } from "./provider";
import { telnyxProvider } from "./telnyx";

export type { CallProvider } from "./provider";
export type {
  CallDirection,
  CallDisposition,
  CallState,
  NormalizedCallEvent,
  PlaceCallOptions,
  PlacedCall,
  ProviderToken,
  RecordingEventType,
} from "./provider";

/** Nome do provedor de telefonia ativo (default: telnyx). */
export const ACTIVE_PROVIDER = process.env.TELEPHONY_PROVIDER || "telnyx";

/** Retorna o adapter de telefonia ativo. */
export function getProvider(): CallProvider {
  switch (ACTIVE_PROVIDER) {
    case "telnyx":
    default:
      return telnyxProvider;
  }
}

/** Conveniência: estamos em modo simulado? */
export function isMockTelephony(): boolean {
  return getProvider().isMock;
}
