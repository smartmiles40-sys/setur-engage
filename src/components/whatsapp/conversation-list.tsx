"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Avatar } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";

export type ConversationSummary = {
  leadId: string;
  name: string;
  company: string | null;
  phone: string | null;
  lastBody: string | null;
  lastDirection: "inbound" | "outbound";
  lastAt: string;
  total: number;
};

function relative(iso: string) {
  const diff = Date.now() - new Date(iso).getTime();
  const min = Math.floor(diff / 60000);
  if (min < 1) return "agora";
  if (min < 60) return `${min}min`;
  const h = Math.floor(min / 60);
  if (h < 24) return `${h}h`;
  return `${Math.floor(h / 24)}d`;
}

export function ConversationList({ items }: { items: ConversationSummary[] }) {
  const params = useSearchParams();
  const active = params.get("lead");

  if (items.length === 0) {
    return (
      <p className="px-4 py-8 text-center text-sm text-muted-foreground">
        Nenhuma conversa de WhatsApp ainda.
      </p>
    );
  }

  return (
    <ul className="divide-y divide-border">
      {items.map((c) => {
        const selected = c.leadId === active;
        return (
          <li key={c.leadId}>
            <Link
              href={`/whatsapp?lead=${c.leadId}`}
              className={cn(
                "flex items-center gap-3 px-4 py-3 transition-colors hover:bg-accent",
                selected && "bg-accent",
              )}
            >
              <Avatar name={c.name} className="size-10" />
              <div className="min-w-0 flex-1">
                <div className="flex items-baseline justify-between gap-2">
                  <p className="truncate text-sm font-medium">{c.name}</p>
                  <span className="shrink-0 text-[11px] text-muted-foreground">
                    {relative(c.lastAt)}
                  </span>
                </div>
                <p className="truncate text-xs text-muted-foreground">
                  {c.lastDirection === "outbound" && (
                    <span className="text-foreground/70">Você: </span>
                  )}
                  {c.lastBody ?? "(anexo)"}
                </p>
              </div>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
