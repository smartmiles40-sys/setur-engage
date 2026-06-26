"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  useSensor,
  useSensors,
  useDraggable,
  useDroppable,
  pointerWithin,
  type DragStartEvent,
  type DragEndEvent,
} from "@dnd-kit/core";
import { CSS } from "@dnd-kit/utilities";
import { LeadCard } from "./lead-card";
import { moveLeadStage } from "@/app/(app)/leads/actions";
import { STAGE_FALLBACK_COLOR, type LeadWithOwner, type StageLite } from "@/lib/leads-types";
import { cn } from "@/lib/utils";

type Props = {
  stages: StageLite[];
  leads: LeadWithOwner[];
  showOwner: boolean;
};

/** Coluna droppable. */
function Column({
  stage,
  count,
  children,
  isOver,
}: {
  stage: StageLite;
  count: number;
  children: React.ReactNode;
  isOver: boolean;
}) {
  const { setNodeRef } = useDroppable({ id: stage.id });
  const color = stage.color ?? STAGE_FALLBACK_COLOR;

  return (
    <div className="flex w-72 shrink-0 flex-col">
      <div className="mb-2 flex items-center justify-between px-1">
        <div className="flex items-center gap-2">
          <span
            className="size-2.5 rounded-full"
            style={{ backgroundColor: color }}
          />
          <h3 className="text-sm font-semibold text-foreground">{stage.name}</h3>
        </div>
        <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground">
          {count}
        </span>
      </div>
      <div
        ref={setNodeRef}
        className={cn(
          "flex min-h-[8rem] flex-1 flex-col gap-2 rounded-xl border border-dashed p-2 transition-colors",
          isOver
            ? "border-primary/50 bg-primary/5"
            : "border-border bg-muted/30",
        )}
      >
        {children}
      </div>
    </div>
  );
}

/** Card draggable que abre o detalhe ao clicar. */
function DraggableCard({
  lead,
  showOwner,
  onOpen,
}: {
  lead: LeadWithOwner;
  showOwner: boolean;
  onOpen: (id: string) => void;
}) {
  const { attributes, listeners, setNodeRef, transform, isDragging } =
    useDraggable({ id: lead.id });

  return (
    <LeadCard
      ref={setNodeRef}
      lead={lead}
      showOwner={showOwner}
      dragging={isDragging}
      onOpen={() => onOpen(lead.id)}
      handleProps={{ ...attributes, ...listeners }}
      style={{
        transform: CSS.Translate.toString(transform),
        opacity: isDragging ? 0.4 : 1,
      }}
    />
  );
}

export function LeadsBoard({ stages, leads, showOwner }: Props) {
  const router = useRouter();
  // Estado otimista local de stage_id por lead.
  const [overrides, setOverrides] = useState<Record<string, string>>({});
  const [activeId, setActiveId] = useState<string | null>(null);
  const [overColumn, setOverColumn] = useState<string | null>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
  );

  const stageOf = (lead: LeadWithOwner) =>
    overrides[lead.id] ?? lead.stage_id ?? "__none__";

  const grouped = useMemo(() => {
    const map = new Map<string, LeadWithOwner[]>();
    for (const s of stages) map.set(s.id, []);
    for (const lead of leads) {
      const sid = stageOf(lead);
      if (map.has(sid)) map.get(sid)!.push(lead);
    }
    return map;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stages, leads, overrides]);

  const activeLead = activeId
    ? leads.find((l) => l.id === activeId) ?? null
    : null;

  function onDragStart(e: DragStartEvent) {
    setActiveId(String(e.active.id));
  }

  function onDragOver(e: { over: { id: string | number } | null }) {
    setOverColumn(e.over ? String(e.over.id) : null);
  }

  async function onDragEnd(e: DragEndEvent) {
    const leadId = String(e.active.id);
    const toStage = e.over ? String(e.over.id) : null;
    setActiveId(null);
    setOverColumn(null);
    if (!toStage) return;

    const lead = leads.find((l) => l.id === leadId);
    const fromStage = lead ? stageOf(lead) : null;
    if (!lead || fromStage === toStage || !stages.some((s) => s.id === toStage))
      return;

    // Update otimista.
    setOverrides((prev) => ({ ...prev, [leadId]: toStage }));

    const res = await moveLeadStage(
      leadId,
      toStage,
      fromStage === "__none__" ? null : fromStage,
    );

    if (!res.ok) {
      // Reverte em caso de erro.
      setOverrides((prev) => {
        const next = { ...prev };
        delete next[leadId];
        return next;
      });
    }
    // Sincroniza dados do server (timeline, contadores).
    router.refresh();
  }

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={pointerWithin}
      onDragStart={onDragStart}
      onDragOver={onDragOver}
      onDragEnd={onDragEnd}
    >
      <div className="flex gap-4 overflow-x-auto pb-4">
        {stages.map((stage) => {
          const items = grouped.get(stage.id) ?? [];
          return (
            <Column
              key={stage.id}
              stage={stage}
              count={items.length}
              isOver={overColumn === stage.id}
            >
              {items.map((lead) => (
                <DraggableCard
                  key={lead.id}
                  lead={lead}
                  showOwner={showOwner}
                  onOpen={(id) => router.push(`/leads/${id}`)}
                />
              ))}
              {items.length === 0 && (
                <p className="px-1 py-6 text-center text-xs text-muted-foreground">
                  Sem leads
                </p>
              )}
            </Column>
          );
        })}
      </div>

      <DragOverlay dropAnimation={null}>
        {activeLead ? (
          <div className="w-72 rotate-2">
            <LeadCard lead={activeLead} showOwner={showOwner} dragging />
          </div>
        ) : null}
      </DragOverlay>
    </DndContext>
  );
}
