"use client";

import { useMemo, useState } from "react";
import { KanbanSquare, List, X } from "lucide-react";
import { LeadsBoard } from "./leads-board";
import { LeadsList } from "./leads-list";
import { cn } from "@/lib/utils";
import type {
  LeadWithOwner,
  StageLite,
  OwnerLite,
} from "@/lib/leads-types";

type View = "kanban" | "lista";

export function LeadsView({
  stages,
  leads,
  owners,
  showOwner,
}: {
  stages: StageLite[];
  leads: LeadWithOwner[];
  owners: OwnerLite[];
  /** true => gestor: mostra coluna/filtro de dono. */
  showOwner: boolean;
}) {
  const [view, setView] = useState<View>("kanban");
  const [stageFilter, setStageFilter] = useState<string>("");
  const [ownerFilter, setOwnerFilter] = useState<string>("");

  const filtered = useMemo(() => {
    return leads.filter((l) => {
      if (stageFilter && l.stage_id !== stageFilter) return false;
      if (showOwner && ownerFilter && l.owner_id !== ownerFilter) return false;
      return true;
    });
  }, [leads, stageFilter, ownerFilter, showOwner]);

  const hasFilters = Boolean(stageFilter || (showOwner && ownerFilter));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        {/* Filtros */}
        <div className="flex flex-wrap items-center gap-2">
          <FilterSelect
            value={stageFilter}
            onChange={setStageFilter}
            placeholder="Todos os estágios"
          >
            {stages.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </FilterSelect>

          {showOwner && (
            <FilterSelect
              value={ownerFilter}
              onChange={setOwnerFilter}
              placeholder="Todos os donos"
            >
              {owners.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.full_name ?? "Sem nome"}
                </option>
              ))}
            </FilterSelect>
          )}

          {hasFilters && (
            <button
              type="button"
              onClick={() => {
                setStageFilter("");
                setOwnerFilter("");
              }}
              className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs text-muted-foreground transition-colors hover:text-foreground"
            >
              <X className="size-3" />
              Limpar
            </button>
          )}

          <span className="text-xs text-muted-foreground">
            {filtered.length} lead{filtered.length === 1 ? "" : "s"}
          </span>
        </div>

        {/* Toggle de visão */}
        <div className="inline-flex rounded-lg border border-border bg-card p-0.5">
          <ToggleButton
            active={view === "kanban"}
            onClick={() => setView("kanban")}
            icon={<KanbanSquare className="size-4" />}
            label="Kanban"
          />
          <ToggleButton
            active={view === "lista"}
            onClick={() => setView("lista")}
            icon={<List className="size-4" />}
            label="Lista"
          />
        </div>
      </div>

      {view === "kanban" ? (
        <LeadsBoard stages={stages} leads={filtered} showOwner={showOwner} />
      ) : (
        <LeadsList leads={filtered} stages={stages} showOwner={showOwner} />
      )}
    </div>
  );
}

function ToggleButton({
  active,
  onClick,
  icon,
  label,
}: {
  active: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  label: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium transition-colors",
        active
          ? "bg-primary text-primary-foreground shadow-sm"
          : "text-muted-foreground hover:text-foreground",
      )}
    >
      {icon}
      <span className="hidden sm:inline">{label}</span>
    </button>
  );
}

function FilterSelect({
  value,
  onChange,
  placeholder,
  children,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
  children: React.ReactNode;
}) {
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className={cn(
        "h-9 rounded-md border border-input bg-card px-3 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        value ? "text-foreground" : "text-muted-foreground",
      )}
    >
      <option value="">{placeholder}</option>
      {children}
    </select>
  );
}
