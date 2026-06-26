/**
 * Camada de telefonia PROVIDER-AGNOSTIC.
 *
 * Interface única que qualquer provedor VoIP (Telnyx, Zadarma, Total IP…)
 * implementa. O resto do app fala SÓ com esta interface — trocar de provedor
 * é trocar o adapter em `index.ts`, sem mexer na UI nem nas Server Actions.
 *
 * SPEC §5.1: getToken / placeCall / endCall / onRecording.
 */

import type { CallDirection, CallDisposition } from "@/lib/database.types";

export type { CallDirection, CallDisposition };

/** Estado da chamada na perspectiva do softphone (client). */
export type CallState =
  | "idle" // sem chamada
  | "dialing" // discando, aguardando atender
  | "in-call" // conversa em andamento
  | "ended" // encerrada (pré-disposição)
  | "error";

/** Token efêmero para o SDK WebRTC autenticar o softphone no navegador. */
export interface ProviderToken {
  /** JWT/credencial efêmera do provedor (fake no modo mock). */
  token: string;
  /** Login SIP/identidade, quando o provedor exigir. */
  login?: string;
  /** Epoch (ms) de expiração — o client renova antes disso. */
  expiresAt: number;
  /** Número de origem (caller ID) configurado. */
  fromNumber?: string;
}

export interface PlaceCallOptions {
  /** Destino em E.164 (ex.: +5511999999999). */
  to: string;
  /** Caller ID; default = número do provedor (env). */
  from?: string;
  /** Lead associado — propaga para o webhook via client_state. */
  leadId?: string;
  /** SDR que originou — propaga para o webhook via client_state. */
  userId?: string;
  /** Liga a gravação nesta chamada (default true). */
  record?: boolean;
}

export interface PlacedCall {
  /** ID da chamada no provedor (provider_call_id na tabela calls). */
  callId: string;
  /** Nome do provedor (ex.: "telnyx"). */
  provider: string;
  direction: CallDirection;
  to: string;
  from: string;
  /** ISO de início. */
  startedAt: string;
}

/** Eventos normalizados que o webhook do provedor entrega ao app. */
export type RecordingEventType =
  | "call.initiated"
  | "call.answered"
  | "call.hangup"
  | "recording.saved";

/**
 * Payload normalizado de um evento de webhook, já traduzido do formato
 * cru do provedor para o vocabulário do app. O adapter expõe `parseWebhook`
 * para fazer essa tradução; a rota só persiste o resultado.
 */
export interface NormalizedCallEvent {
  type: RecordingEventType;
  /** provider_call_id. */
  callId: string;
  provider: string;
  /** Vem do client_state ecoado pelo provedor. */
  leadId?: string;
  userId?: string;
  direction?: CallDirection;
  /** Duração final (em call.hangup). */
  durationSeconds?: number;
  /** URL da gravação (em recording.saved). */
  recordingUrl?: string;
  /** Disposição inferida do provedor, se houver. */
  disposition?: CallDisposition;
  /** ISO de início, quando o evento traz. */
  startedAt?: string;
  /** Evento cru, para debug/auditoria. */
  raw?: unknown;
}

/**
 * Contrato que todo adapter de telefonia implementa.
 * Métodos server-side (getToken, parseWebhook, verifySignature) rodam em
 * Route Handlers / Server Actions; placeCall/endCall podem ser server (REST)
 * ou orquestrados pelo SDK no client conforme o provedor.
 */
export interface CallProvider {
  /** Nome canônico — vai para a coluna `provider` da tabela calls. */
  readonly name: string;

  /** Está em modo simulado (sem credenciais reais)? */
  readonly isMock: boolean;

  /** Credencial efêmera para o softphone WebRTC autenticar no navegador. */
  getToken(opts?: { userId?: string }): Promise<ProviderToken>;

  /** Inicia uma chamada de saída. */
  placeCall(opts: PlaceCallOptions): Promise<PlacedCall>;

  /** Encerra uma chamada pelo seu provider_call_id. */
  endCall(callId: string): Promise<void>;

  /**
   * Valida a assinatura de um webhook recebido. No modo mock retorna true.
   * `payload` é o corpo cru (string); `headers` traz os cabeçalhos de assinatura.
   */
  verifySignature(payload: string, headers: Record<string, string>): boolean;

  /**
   * Traduz um evento cru do webhook para o formato normalizado do app.
   * Retorna null quando o evento não é relevante.
   */
  parseWebhook(body: unknown): NormalizedCallEvent | null;

  /**
   * Registra um handler para eventos de gravação/status (uso opcional em
   * contextos long-lived; o caminho principal é o webhook + parseWebhook).
   */
  onRecording(handler: (event: NormalizedCallEvent) => void): void;
}
