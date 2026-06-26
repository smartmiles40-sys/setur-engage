"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  StickyNote,
  CheckSquare,
  Phone,
  MessageCircle,
  Loader2,
} from "lucide-react";
import {
  addNote,
  addTask,
  logQuickActivity,
  type QuickActionState,
} from "@/app/(app)/leads/[id]/actions";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type Panel = "note" | "task" | null;

export function QuickActions({ leadId }: { leadId: string }) {
  const router = useRouter();
  const [panel, setPanel] = useState<Panel>(null);
  const [busy, setBusy] = useState<"call" | "whatsapp" | null>(null);

  async function placeholder(type: "call" | "whatsapp") {
    setBusy(type);
    await logQuickActivity(leadId, type);
    setBusy(null);
    router.refresh();
  }

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-2">
        <ActionButton
          icon={<StickyNote className="size-4" />}
          label="Nota"
          active={panel === "note"}
          onClick={() => setPanel((p) => (p === "note" ? null : "note"))}
        />
        <ActionButton
          icon={<CheckSquare className="size-4" />}
          label="Nova tarefa"
          active={panel === "task"}
          onClick={() => setPanel((p) => (p === "task" ? null : "task"))}
        />
        <ActionButton
          icon={
            busy === "call" ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <Phone className="size-4" />
            )
          }
          label="Ligar"
          disabled={busy !== null}
          onClick={() => placeholder("call")}
        />
        <ActionButton
          icon={
            busy === "whatsapp" ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <MessageCircle className="size-4" />
            )
          }
          label="WhatsApp"
          disabled={busy !== null}
          onClick={() => placeholder("whatsapp")}
        />
      </div>

      {panel === "note" && (
        <NoteForm leadId={leadId} onDone={() => setPanel(null)} />
      )}
      {panel === "task" && (
        <TaskForm leadId={leadId} onDone={() => setPanel(null)} />
      )}
    </div>
  );
}

function ActionButton({
  icon,
  label,
  onClick,
  active,
  disabled,
}: {
  icon: React.ReactNode;
  label: string;
  onClick: () => void;
  active?: boolean;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={cn(
        "inline-flex h-9 items-center justify-center gap-2 rounded-md border text-sm font-medium transition-colors disabled:pointer-events-none disabled:opacity-50",
        active
          ? "border-primary/40 bg-primary/10 text-primary"
          : "border-input bg-card text-foreground hover:bg-accent",
      )}
    >
      {icon}
      {label}
    </button>
  );
}

function NoteForm({
  leadId,
  onDone,
}: {
  leadId: string;
  onDone: () => void;
}) {
  const router = useRouter();
  const action = addNote.bind(null, leadId);
  const [state, formAction, pending] = useActionState<
    QuickActionState,
    FormData
  >(action, null);
  const ref = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state?.ok) {
      ref.current?.reset();
      router.refresh();
      onDone();
    }
  }, [state, router, onDone]);

  return (
    <form
      ref={ref}
      action={formAction}
      className="space-y-2 rounded-lg border border-border bg-muted/30 p-3"
    >
      <Label htmlFor="note">Nota</Label>
      <textarea
        id="note"
        name="note"
        rows={3}
        autoFocus
        placeholder="Registre um detalhe da conversa…"
        className="w-full resize-y rounded-md border border-input bg-card px-3 py-2 text-sm shadow-sm transition-colors placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      />
      {state?.error && (
        <p className="text-xs text-danger" role="alert">
          {state.error}
        </p>
      )}
      <div className="flex justify-end gap-2">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={onDone}
        >
          Cancelar
        </Button>
        <Button type="submit" size="sm" disabled={pending}>
          {pending ? "Salvando…" : "Salvar nota"}
        </Button>
      </div>
    </form>
  );
}

function TaskForm({
  leadId,
  onDone,
}: {
  leadId: string;
  onDone: () => void;
}) {
  const router = useRouter();
  const action = addTask.bind(null, leadId);
  const [state, formAction, pending] = useActionState<
    QuickActionState,
    FormData
  >(action, null);
  const ref = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state?.ok) {
      ref.current?.reset();
      router.refresh();
      onDone();
    }
  }, [state, router, onDone]);

  const selectCls =
    "h-9 w-full rounded-md border border-input bg-card px-3 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

  return (
    <form
      ref={ref}
      action={formAction}
      className="space-y-3 rounded-lg border border-border bg-muted/30 p-3"
    >
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="title">Tarefa</Label>
        <Input
          id="title"
          name="title"
          autoFocus
          placeholder="Ligar para apresentar proposta"
        />
      </div>
      <div className="grid grid-cols-2 gap-2">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="channel">Canal</Label>
          <select id="channel" name="channel" className={selectCls} defaultValue="call">
            <option value="call">Ligação</option>
            <option value="whatsapp">WhatsApp</option>
            <option value="task">Tarefa</option>
            <option value="email">E-mail</option>
          </select>
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="due_at">Vencimento</Label>
          <Input id="due_at" name="due_at" type="datetime-local" />
        </div>
      </div>
      {state?.error && (
        <p className="text-xs text-danger" role="alert">
          {state.error}
        </p>
      )}
      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" size="sm" onClick={onDone}>
          Cancelar
        </Button>
        <Button type="submit" size="sm" disabled={pending}>
          {pending ? "Criando…" : "Criar tarefa"}
        </Button>
      </div>
    </form>
  );
}
