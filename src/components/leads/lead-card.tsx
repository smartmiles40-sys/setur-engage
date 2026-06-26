"use client";

import { forwardRef } from "react";
import { Phone, Building2, Clock, GripVertical } from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";
import type { LeadWithOwner } from "@/lib/leads-types";

const dtf = new Intl.DateTimeFormat("pt-BR", {
  day: "2-digit",
  month: "short",
});

function nextActionLabel(iso: string | null) {
  if (!iso) return null;
  const d = new Date(iso);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const target = new Date(d);
  target.setHours(0, 0, 0, 0);
  const days = Math.round((target.getTime() - today.getTime()) / 86400000);
  let label = dtf.format(d);
  let overdue = false;
  if (days < 0) {
    label = "Atrasado";
    overdue = true;
  } else if (days === 0) label = "Hoje";
  else if (days === 1) label = "Amanhã";
  return { label, overdue };
}

type Props = {
  lead: LeadWithOwner;
  showOwner?: boolean;
  dragging?: boolean;
  /** Props de listener/attributes do dnd-kit (aplicados no handle). */
  handleProps?: React.HTMLAttributes<HTMLButtonElement>;
  onOpen?: () => void;
  style?: React.CSSProperties;
};

/** Card de lead do Kanban. forwardRef p/ o setNodeRef do dnd-kit. */
export const LeadCard = forwardRef<HTMLDivElement, Props>(function LeadCard(
  { lead, showOwner, dragging, handleProps, onOpen, style },
  ref,
) {
  const na = nextActionLabel(lead.next_action_at);

  return (
    <div
      ref={ref}
      style={style}
      className={cn(
        "group relative rounded-lg border border-border bg-card p-3 shadow-sm transition-shadow",
        dragging
          ? "shadow-lg ring-2 ring-primary/40"
          : "hover:border-primary/40 hover:shadow-md",
      )}
    >
      <div className="flex items-start gap-2">
        <button
          type="button"
          aria-label="Arrastar"
          className="-ml-1 mt-0.5 cursor-grab touch-none text-muted-foreground/40 transition-colors hover:text-muted-foreground active:cursor-grabbing"
          {...handleProps}
        >
          <GripVertical className="size-4" />
        </button>

        <button
          type="button"
          onClick={onOpen}
          className="min-w-0 flex-1 text-left"
        >
          <p className="truncate text-sm font-semibold text-card-foreground">
            {lead.name}
          </p>
          {lead.company && (
            <p className="mt-0.5 flex items-center gap-1 truncate text-xs text-muted-foreground">
              <Building2 className="size-3 shrink-0" />
              <span className="truncate">{lead.company}</span>
            </p>
          )}
        </button>

        {showOwner && lead.owner && (
          <Avatar
            name={lead.owner.full_name}
            src={lead.owner.avatar_url}
            className="size-6"
          />
        )}
      </div>

      <div className="mt-2 flex items-center justify-between gap-2">
        {lead.phone ? (
          <span className="flex items-center gap-1 truncate text-xs text-muted-foreground">
            <Phone className="size-3 shrink-0" />
            <span className="truncate">{lead.phone}</span>
          </span>
        ) : (
          <span />
        )}

        {na && (
          <span
            className={cn(
              "flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium",
              na.overdue
                ? "bg-danger/10 text-danger"
                : "bg-muted text-muted-foreground",
            )}
          >
            <Clock className="size-3" />
            {na.label}
          </span>
        )}
      </div>
    </div>
  );
});
