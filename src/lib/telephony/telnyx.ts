/**
 * ┌─────────────────────────────────────────────────────────────────────────┐
 * │ ADAPTER TELNYX — estado atual: MOCK (sem credenciais)                    │
 * └─────────────────────────────────────────────────────────────────────────┘
 *
 * Hoje roda 100% simulado: token fake, call ids fake, eventos de webhook
 * aceitos sem validar assinatura. Quando `INTEGRATIONS_MODE === "live"`, os
 * pontos marcados com TODO(live) passam a falar com a Telnyx de verdade.
 *
 * ── O QUE FALTA PARA IR LIVE ────────────────────────────────────────────────
 *   1. Conta Telnyx (Mission Control) com:
 *        • API Key V2            → env TELNYX_API_KEY
 *        • Voice API / Call Control Application (Connection)
 *                                → env TELNYX_CONNECTION_ID
 *        • Credential / SIP Connection p/ o softphone WebRTC
 *                                → env TELNYX_SIP_CONNECTION_ID
 *        • Número BR comprado (caller ID, E.164)
 *                                → env TELNYX_FROM_NUMBER
 *   2. Webhook configurado na Connection apontando para:
 *        {NEXT_PUBLIC_APP_URL}/api/telnyx/webhook   (eventos de status + gravação)
 *      e habilitar "Record" na Connection (ou passar record no placeCall).
 *   3. Validação de assinatura: usar a Public Key da Telnyx (Ed25519) para
 *      verificar os headers `telnyx-signature-ed25519` + `telnyx-timestamp`.
 *      → env TELNYX_PUBLIC_KEY (ver verifySignature abaixo).
 *   4. SDK WebRTC no navegador: instalar `@telnyx/webrtc` (NÃO instalado hoje
 *      — ver import dinâmico comentado em src/components/telephony/softphone.tsx)
 *      e gerar token via On-Demand Credential / JWT.
 *   5. Trocar INTEGRATIONS_MODE=mock → live no .env.local.
 *
 * Doc: https://developers.telnyx.com/docs/voice/programmable-voice
 *      https://developers.telnyx.com/docs/voice/webrtc
 * ────────────────────────────────────────────────────────────────────────────
 */

import type {
  CallProvider,
  NormalizedCallEvent,
  PlaceCallOptions,
  PlacedCall,
  ProviderToken,
  RecordingEventType,
} from "./provider";

const PROVIDER_NAME = "telnyx";
const TOKEN_TTL_MS = 10 * 60 * 1000; // 10 min

function isLive(): boolean {
  return process.env.INTEGRATIONS_MODE === "live";
}

/** Gera um id pseudo-aleatório para o modo mock. */
function fakeId(prefix: string): string {
  const rnd = Math.random().toString(36).slice(2, 10);
  return `${prefix}_${Date.now().toString(36)}${rnd}`;
}

/** Mapeia o nome do evento cru da Telnyx para o vocabulário do app. */
const EVENT_MAP: Record<string, RecordingEventType> = {
  "call.initiated": "call.initiated",
  "call.answered": "call.answered",
  "call.hangup": "call.hangup",
  "call.recording.saved": "recording.saved",
};

export class TelnyxProvider implements CallProvider {
  readonly name = PROVIDER_NAME;
  private handlers: ((e: NormalizedCallEvent) => void)[] = [];

  get isMock(): boolean {
    return !isLive();
  }

  async getToken(opts?: { userId?: string }): Promise<ProviderToken> {
    const fromNumber = process.env.TELNYX_FROM_NUMBER || "+5500000000000";

    if (this.isMock) {
      return {
        token: `mock-telnyx-token-${opts?.userId ?? "anon"}-${fakeId("tok")}`,
        login: `mock-sip-${opts?.userId ?? "anon"}`,
        expiresAt: Date.now() + TOKEN_TTL_MS,
        fromNumber,
      };
    }

    // TODO(live): gerar On-Demand Credential / JWT efêmero para o WebRTC.
    //   POST https://api.telnyx.com/v2/telephony_credentials
    //     { connection_id: TELNYX_SIP_CONNECTION_ID }   → credential.id
    //   POST https://api.telnyx.com/v2/telephony_credentials/{id}/token → JWT
    //   Authorization: Bearer ${process.env.TELNYX_API_KEY}
    throw new Error(
      "TelnyxProvider.getToken: modo live ainda não implementado (faltam credenciais).",
    );
  }

  async placeCall(opts: PlaceCallOptions): Promise<PlacedCall> {
    const from = opts.from || process.env.TELNYX_FROM_NUMBER || "+5500000000000";
    const startedAt = new Date().toISOString();

    if (this.isMock) {
      return {
        callId: fakeId("call"),
        provider: PROVIDER_NAME,
        direction: "outbound",
        to: opts.to,
        from,
        startedAt,
      };
    }

    // TODO(live): iniciar a chamada via Call Control.
    //   POST https://api.telnyx.com/v2/calls
    //     {
    //       connection_id: TELNYX_CONNECTION_ID,
    //       to: opts.to,
    //       from,
    //       record: opts.record === false ? undefined : "record-from-answer",
    //       client_state: base64({ leadId, userId })  // ecoa nos webhooks
    //     }
    //   Authorization: Bearer ${process.env.TELNYX_API_KEY}
    //   → resposta traz data.call_control_id (= provider_call_id)
    throw new Error(
      "TelnyxProvider.placeCall: modo live ainda não implementado (faltam credenciais).",
    );
  }

  async endCall(callId: string): Promise<void> {
    if (this.isMock) {
      // Mock: nada a fazer no servidor; o softphone encerra localmente.
      return;
    }

    // TODO(live): POST https://api.telnyx.com/v2/calls/{call_control_id}/actions/hangup
    //   Authorization: Bearer ${process.env.TELNYX_API_KEY}
    void callId;
    throw new Error(
      "TelnyxProvider.endCall: modo live ainda não implementado (faltam credenciais).",
    );
  }

  verifySignature(
    payload: string,
    headers: Record<string, string>,
  ): boolean {
    if (this.isMock) {
      // Mock: aceita qualquer webhook (sem assinatura).
      return true;
    }

    // TODO(live): validar a assinatura Ed25519 da Telnyx.
    //   const signature = headers["telnyx-signature-ed25519"];
    //   const timestamp = headers["telnyx-timestamp"];
    //   verificar com a Public Key (env TELNYX_PUBLIC_KEY) sobre
    //   `${timestamp}|${payload}` usando tweetnacl/nacl.sign.detached.verify,
    //   e rejeitar timestamps muito antigos (replay > 5 min).
    void payload;
    void headers;
    return false;
  }

  parseWebhook(body: unknown): NormalizedCallEvent | null {
    // Formato Telnyx: { data: { event_type, payload: {...} } }
    const data = (body as { data?: Record<string, unknown> })?.data;
    if (!data) return null;

    const eventType = String(data.event_type ?? "");
    const type = EVENT_MAP[eventType];
    if (!type) return null;

    const payload = (data.payload ?? {}) as Record<string, unknown>;

    // client_state é base64(JSON({ leadId, userId })) que ecoamos no placeCall.
    let leadId: string | undefined;
    let userId: string | undefined;
    const clientState = payload.client_state;
    if (typeof clientState === "string" && clientState.length > 0) {
      try {
        const decoded = JSON.parse(
          Buffer.from(clientState, "base64").toString("utf8"),
        ) as { leadId?: string; userId?: string };
        leadId = decoded.leadId;
        userId = decoded.userId;
      } catch {
        // client_state ilegível — ignora (segue sem associação).
      }
    }

    const callId = String(
      payload.call_control_id ?? payload.call_session_id ?? "",
    );
    if (!callId) return null;

    const event: NormalizedCallEvent = {
      type,
      callId,
      provider: PROVIDER_NAME,
      leadId,
      userId,
      direction:
        payload.direction === "incoming" ? "inbound" : "outbound",
      raw: body,
    };

    if (typeof payload.start_time === "string") {
      event.startedAt = payload.start_time;
    }

    if (type === "call.hangup") {
      // Telnyx manda hangup_cause + (em alguns planos) call_duration_secs.
      const dur =
        typeof payload.call_duration_secs === "number"
          ? payload.call_duration_secs
          : Number(payload.call_duration_secs ?? 0);
      if (!Number.isNaN(dur) && dur > 0) event.durationSeconds = dur;

      // Disposição básica inferível do hangup_cause; o SDR refina na UI.
      const cause = String(payload.hangup_cause ?? "");
      if (cause === "no_answer" || cause === "timeout") {
        event.disposition = "nao_atendeu";
      }
    }

    if (type === "recording.saved") {
      // Telnyx entrega recording_urls.mp3 / .wav.
      const urls = payload.recording_urls as
        | Record<string, string>
        | undefined;
      const publicUrls = payload.public_recording_urls as
        | Record<string, string>
        | undefined;
      event.recordingUrl =
        urls?.mp3 ??
        urls?.wav ??
        publicUrls?.mp3 ??
        publicUrls?.wav ??
        (typeof payload.recording_url === "string"
          ? payload.recording_url
          : undefined);
    }

    return event;
  }

  onRecording(handler: (event: NormalizedCallEvent) => void): void {
    this.handlers.push(handler);
  }
}

/** Singleton do adapter Telnyx. */
export const telnyxProvider = new TelnyxProvider();
