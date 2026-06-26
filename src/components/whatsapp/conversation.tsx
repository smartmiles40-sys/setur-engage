"use client";

import { useActionState, useEffect, useRef } from "react";
import { Send, MessageCircle } from "lucide-react";
import {
  sendWhatsappMessage,
  type SendState,
} from "@/app/(app)/whatsapp/actions";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import type { WaMessage } from "@/lib/database.types";

export type ConversationLead = {
  id: string;
  name: string;
  company: string | null;
  phone: string | null;
};

function formatTime(iso: string) {
  const d = new Date(iso);
  return d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
}

function MessageBubble({ message }: { message: WaMessage }) {
  const out = message.direction === "outbound";
  return (
    <div className={cn("flex", out ? "justify-end" : "justify-start")}>
      <div
        className={cn(
          "max-w-[75%] rounded-2xl px-3 py-2 text-sm shadow-sm",
          out
            ? "rounded-br-sm bg-success/10 text-foreground"
            : "rounded-bl-sm bg-muted text-foreground",
        )}
      >
        {message.body && <p className="whitespace-pre-wrap break-words">{message.body}</p>}
        {message.media_url && (
          <a
            href={message.media_url}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-1 block text-xs font-medium text-primary hover:underline"
          >
            Ver anexo
          </a>
        )}
        <div className="mt-0.5 flex items-center justify-end gap-1 text-[10px] text-muted-foreground">
          <span>{formatTime(message.created_at)}</span>
          {out && message.status && (
            <span className="uppercase tracking-wide">· {message.status}</span>
          )}
        </div>
      </div>
    </div>
  );
}

export function Conversation({
  lead,
  messages,
}: {
  lead: ConversationLead | null;
  messages: WaMessage[];
}) {
  const [state, formAction, pending] = useActionState<SendState, FormData>(
    sendWhatsappMessage,
    null,
  );
  const formRef = useRef<HTMLFormElement>(null);
  const endRef = useRef<HTMLDivElement>(null);

  // Limpa o campo após envio bem-sucedido.
  useEffect(() => {
    if (state?.ok) formRef.current?.reset();
  }, [state]);

  // Rola para a última mensagem.
  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end" });
  }, [messages.length]);

  if (!lead) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-3 text-center text-muted-foreground">
        <span className="grid size-12 place-items-center rounded-full bg-muted">
          <MessageCircle className="size-6" />
        </span>
        <p className="text-sm">Selecione uma conversa para começar.</p>
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col">
      {/* Cabeçalho da conversa */}
      <div className="flex items-center gap-3 border-b border-border px-4 py-3">
        <Avatar name={lead.name} />
        <div className="min-w-0">
          <p className="truncate text-sm font-medium">{lead.name}</p>
          <p className="truncate text-xs text-muted-foreground">
            {lead.phone ?? "Sem telefone"}
            {lead.company ? ` · ${lead.company}` : ""}
          </p>
        </div>
      </div>

      {/* Mensagens */}
      <div className="flex-1 space-y-2 overflow-y-auto px-4 py-4">
        {messages.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted-foreground">
            Nenhuma mensagem ainda. Envie a primeira abaixo.
          </p>
        ) : (
          messages.map((m) => <MessageBubble key={m.id} message={m} />)
        )}
        <div ref={endRef} />
      </div>

      {/* Campo de envio */}
      <form
        ref={formRef}
        action={formAction}
        className="border-t border-border p-3"
      >
        <input type="hidden" name="leadId" value={lead.id} />
        <div className="flex items-center gap-2">
          <Input
            name="body"
            placeholder={
              lead.phone ? "Escreva uma mensagem…" : "Lead sem telefone"
            }
            autoComplete="off"
            disabled={pending || !lead.phone}
            required
          />
          <Button
            type="submit"
            size="icon"
            disabled={pending || !lead.phone}
            aria-label="Enviar"
          >
            <Send className="size-4" />
          </Button>
        </div>
        {state?.error && (
          <p className="mt-1.5 text-xs text-danger" role="alert">
            {state.error}
          </p>
        )}
      </form>
    </div>
  );
}
