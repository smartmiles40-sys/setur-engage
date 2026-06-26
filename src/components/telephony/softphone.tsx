"use client";

/**
 * Softphone (discador) no navegador.
 *
 * Hoje em MOCK: a chamada é simulada inteiramente no client (sem áudio real).
 * Quando for live, o `@telnyx/webrtc` (NÃO instalado hoje) assume o transporte
 * de mídia — ver o bloco de import dinâmico comentado em `useTelnyxClient`.
 *
 * Estados: idle → dialing → in-call → (encerra) → disposition.
 *
 * Exporta:
 *   <CallButton leadId phone /> — botão reutilizável que abre o softphone.
 *   <Softphone .../>            — o modal do discador em si.
 */

import * as React from "react";
import { Phone, PhoneOff, Mic, MicOff, X, Loader2, Voicemail } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  startCall,
  hangupCall,
  saveDisposition,
} from "@/app/(app)/telefonia/actions";
import type { CallState } from "@/lib/telephony";
import type { CallDisposition } from "@/lib/database.types";
import {
  DISPOSITION_META,
  DISPOSITION_ORDER,
  formatDuration,
} from "./dispositions";

// ── Hook do cliente Telnyx WebRTC (placeholder MOCK) ────────────────────────
//
// TODO(live): instalar @telnyx/webrtc e ligar a mídia real.
//   const { TelnyxRTC } = await import("@telnyx/webrtc");
//   const client = new TelnyxRTC({ login_token: token });
//   client.on("telnyx.ready", ...); client.on("telnyx.notification", ...);
//   const call = client.newCall({ destinationNumber, callerNumber });
//   call.muteAudio() / call.unmuteAudio() / call.hangup();
// Por ora não importamos nada — a simulação roda 100% local.

type Props = {
  leadId?: string;
  phone: string;
  leadName?: string;
  open: boolean;
  onClose: () => void;
};

export function Softphone({ leadId, phone, leadName, open, onClose }: Props) {
  const [state, setState] = React.useState<CallState>("idle");
  const [muted, setMuted] = React.useState(false);
  const [seconds, setSeconds] = React.useState(0);
  const [providerCallId, setProviderCallId] = React.useState<string | null>(
    null,
  );
  const [isMock, setIsMock] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [showDisposition, setShowDisposition] = React.useState(false);
  const [notes, setNotes] = React.useState("");
  const [saving, setSaving] = React.useState(false);
  const [done, setDone] = React.useState(false);

  const tickRef = React.useRef<ReturnType<typeof setInterval> | null>(null);
  const answerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearTimers = React.useCallback(() => {
    if (tickRef.current) clearInterval(tickRef.current);
    if (answerRef.current) clearTimeout(answerRef.current);
    tickRef.current = null;
    answerRef.current = null;
  }, []);

  // Limpa timers ao desmontar. O estado começa zerado a cada montagem:
  // os callers (<CallButton/>, <QuickDial/>) montam o softphone só quando
  // abrem, então não é preciso resetar via efeito (evita cascata de renders).
  React.useEffect(() => clearTimers, [clearTimers]);

  async function handleDial() {
    setError(null);
    setState("dialing");
    const res = await startCall({ leadId, phone });
    if (!res.ok) {
      setError(res.error);
      setState("error");
      return;
    }
    setProviderCallId(res.call.callId);
    setIsMock(res.mock);

    // Mock: simula o "atendeu" após ~1.6s e começa a contar a duração.
    // Live: o evento telnyx.notification (call.answered) dispara isto.
    answerRef.current = setTimeout(() => {
      setState("in-call");
      tickRef.current = setInterval(() => setSeconds((s) => s + 1), 1000);
    }, 1600);
  }

  function handleHangup() {
    clearTimers();
    if (providerCallId) void hangupCall(providerCallId);
    setState("ended");
    setShowDisposition(true);
  }

  function toggleMute() {
    setMuted((m) => !m);
    // TODO(live): call.muteAudio() / call.unmuteAudio()
  }

  async function handleSaveDisposition(disposition: CallDisposition) {
    if (!providerCallId) return;
    setSaving(true);
    const res = await saveDisposition({
      providerCallId,
      leadId,
      disposition,
      durationSeconds: seconds,
      notes,
    });
    setSaving(false);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    setDone(true);
    // Fecha após um beat para o usuário ver o "registrado".
    setTimeout(() => {
      onClose();
    }, 700);
  }

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-black/40 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Discador"
      onClick={(e) => {
        // Fecha só se clicar no backdrop e não houver chamada ativa.
        if (e.target === e.currentTarget && state !== "in-call") onClose();
      }}
    >
      <div className="w-full max-w-sm rounded-2xl border border-border bg-card p-6 text-card-foreground shadow-lg">
        {/* Cabeçalho */}
        <div className="flex items-start justify-between">
          <div className="min-w-0">
            <p className="truncate text-lg font-semibold tracking-tight">
              {leadName ?? "Discador"}
            </p>
            <p className="truncate text-sm text-muted-foreground">{phone}</p>
          </div>
          <button
            onClick={onClose}
            disabled={state === "in-call"}
            className="rounded-md p-1 text-muted-foreground hover:bg-accent disabled:opacity-40"
            aria-label="Fechar"
          >
            <X className="size-4" />
          </button>
        </div>

        {isMock && (
          <p className="mt-2 rounded-md bg-warning/10 px-2 py-1 text-center text-xs text-warning">
            Modo simulado — sem chamada real (sem credenciais Telnyx)
          </p>
        )}

        {error && (
          <p className="mt-3 rounded-md bg-danger/10 px-3 py-2 text-sm text-danger">
            {error}
          </p>
        )}

        {!showDisposition ? (
          <CallStage
            state={state}
            seconds={seconds}
            muted={muted}
            onDial={handleDial}
            onHangup={handleHangup}
            onToggleMute={toggleMute}
            onRetry={() => setState("idle")}
          />
        ) : (
          <DispositionForm
            seconds={seconds}
            notes={notes}
            saving={saving}
            done={done}
            onNotes={setNotes}
            onPick={handleSaveDisposition}
          />
        )}
      </div>
    </div>
  );
}

// ── Etapa de chamada (idle/dialing/in-call) ─────────────────────────────────
function CallStage({
  state,
  seconds,
  muted,
  onDial,
  onHangup,
  onToggleMute,
  onRetry,
}: {
  state: CallState;
  seconds: number;
  muted: boolean;
  onDial: () => void;
  onHangup: () => void;
  onToggleMute: () => void;
  onRetry: () => void;
}) {
  return (
    <div className="mt-6 flex flex-col items-center">
      {/* Indicador de status */}
      <div className="grid size-20 place-items-center rounded-full bg-muted">
        {state === "dialing" ? (
          <Loader2 className="size-8 animate-spin text-muted-foreground" />
        ) : state === "in-call" ? (
          <Phone className="size-8 text-success" />
        ) : state === "error" ? (
          <Voicemail className="size-8 text-danger" />
        ) : (
          <Phone className="size-8 text-muted-foreground" />
        )}
      </div>

      <p className="mt-4 text-sm font-medium">
        {state === "idle" && "Pronto para discar"}
        {state === "dialing" && "Chamando…"}
        {state === "in-call" && (
          <span className="tabular-nums">{formatDuration(seconds)}</span>
        )}
        {state === "ended" && "Chamada encerrada"}
        {state === "error" && "Não foi possível discar"}
      </p>

      {/* Controles */}
      <div className="mt-6 flex items-center justify-center gap-4">
        {state === "idle" && (
          <Button size="lg" onClick={onDial} className="rounded-full">
            <Phone /> Discar
          </Button>
        )}

        {state === "error" && (
          <Button variant="outline" onClick={onRetry}>
            Tentar de novo
          </Button>
        )}

        {(state === "dialing" || state === "in-call") && (
          <>
            <Button
              variant={muted ? "subtle" : "outline"}
              size="icon"
              onClick={onToggleMute}
              disabled={state !== "in-call"}
              className="rounded-full"
              aria-label={muted ? "Reativar microfone" : "Mudo"}
            >
              {muted ? <MicOff /> : <Mic />}
            </Button>
            <Button
              variant="danger"
              size="icon"
              onClick={onHangup}
              className="rounded-full"
              aria-label="Desligar"
            >
              <PhoneOff />
            </Button>
          </>
        )}
      </div>
    </div>
  );
}

// ── Disposição pós-chamada ──────────────────────────────────────────────────
function DispositionForm({
  seconds,
  notes,
  saving,
  done,
  onNotes,
  onPick,
}: {
  seconds: number;
  notes: string;
  saving: boolean;
  done: boolean;
  onNotes: (v: string) => void;
  onPick: (d: CallDisposition) => void;
}) {
  if (done) {
    return (
      <div className="mt-8 flex flex-col items-center py-4">
        <div className="grid size-14 place-items-center rounded-full bg-success/10">
          <Phone className="size-6 text-success" />
        </div>
        <p className="mt-3 text-sm font-medium">Ligação registrada</p>
      </div>
    );
  }

  return (
    <div className="mt-5">
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium">Como foi a ligação?</p>
        <span className="text-xs tabular-nums text-muted-foreground">
          {formatDuration(seconds)}
        </span>
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2">
        {DISPOSITION_ORDER.map((d) => {
          const meta = DISPOSITION_META[d];
          return (
            <button
              key={d}
              disabled={saving}
              onClick={() => onPick(d)}
              className={cn(
                "rounded-lg border border-border px-3 py-2 text-sm font-medium transition-colors hover:bg-accent disabled:opacity-50",
                "text-left",
              )}
            >
              {meta.label}
            </button>
          );
        })}
      </div>

      <textarea
        value={notes}
        onChange={(e) => onNotes(e.target.value)}
        disabled={saving}
        rows={3}
        placeholder="Notas da ligação (opcional)…"
        className="mt-3 w-full resize-none rounded-md border border-input bg-card px-3 py-2 text-sm shadow-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
      />

      {saving && (
        <p className="mt-2 flex items-center justify-center gap-2 text-xs text-muted-foreground">
          <Loader2 className="size-3 animate-spin" /> Salvando…
        </p>
      )}
    </div>
  );
}

// ── Botão reutilizável que abre o softphone ─────────────────────────────────
type CallButtonProps = {
  leadId?: string;
  phone?: string | null;
  leadName?: string;
  variant?: React.ComponentProps<typeof Button>["variant"];
  size?: React.ComponentProps<typeof Button>["size"];
  className?: string;
  children?: React.ReactNode;
};

export function CallButton({
  leadId,
  phone,
  leadName,
  variant = "outline",
  size = "sm",
  className,
  children,
}: CallButtonProps) {
  const [open, setOpen] = React.useState(false);
  const disabled = !phone;

  return (
    <>
      <Button
        variant={variant}
        size={size}
        className={className}
        disabled={disabled}
        onClick={() => setOpen(true)}
        title={disabled ? "Lead sem telefone" : "Ligar"}
      >
        <Phone />
        {children ?? (size !== "icon" ? "Ligar" : null)}
      </Button>
      {open && phone && (
        <Softphone
          leadId={leadId}
          phone={phone}
          leadName={leadName}
          open={open}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  );
}
