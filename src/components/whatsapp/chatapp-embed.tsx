"use client";

import { MessageCircle, ExternalLink } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Embeda o widget do ChatApp via <iframe>.
 * A URL vem de NEXT_PUBLIC_CHATAPP_WIDGET_URL (exposta ao client). Se estiver
 * vazia (modo mock / sem credenciais), mostra um placeholder com o passo a
 * passo de configuração em vez de um iframe quebrado.
 */
export function ChatappEmbed({ className }: { className?: string }) {
  const widgetUrl = process.env.NEXT_PUBLIC_CHATAPP_WIDGET_URL ?? "";

  if (!widgetUrl) {
    return (
      <div
        className={cn(
          "flex h-full flex-col items-center justify-center gap-4 rounded-xl border border-dashed border-border bg-card p-8 text-center",
          className,
        )}
      >
        <span className="grid size-12 place-items-center rounded-full bg-success/10 text-success">
          <MessageCircle className="size-6" />
        </span>
        <div className="space-y-1">
          <p className="text-sm font-medium">Widget do ChatApp não configurado</p>
          <p className="max-w-sm text-xs text-muted-foreground">
            Para embedar a caixa de entrada oficial do ChatApp aqui, defina a
            variável de ambiente abaixo e configure o webhook de saída.
          </p>
        </div>
        <div className="w-full max-w-sm space-y-2 rounded-lg bg-muted p-3 text-left">
          <code className="block break-all text-xs text-foreground">
            NEXT_PUBLIC_CHATAPP_WIDGET_URL=&lt;url do widget&gt;
          </code>
          <p className="text-[11px] text-muted-foreground">
            E aponte o webhook de saída do ChatApp para{" "}
            <code className="text-foreground">/api/chatapp/webhook</code>.
          </p>
        </div>
        <a
          href="https://chatapp.online"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-primary hover:underline"
        >
          Abrir painel do ChatApp
          <ExternalLink className="size-3" />
        </a>
      </div>
    );
  }

  return (
    <iframe
      src={widgetUrl}
      title="ChatApp WhatsApp"
      className={cn(
        "h-full w-full rounded-xl border border-border bg-card",
        className,
      )}
      allow="microphone; camera; clipboard-write"
    />
  );
}
