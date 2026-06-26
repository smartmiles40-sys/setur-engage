"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { GripVertical, Plus, Trash2, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import type { CadenceChannel } from "@/lib/database.types";
import { CHANNEL_META, CHANNEL_ORDER } from "./channel-meta";
import {
  createCadence,
  updateCadence,
  type ActionResult,
} from "@/lib/cadences";

type DraftStep = {
  uid: string; // chave local estável p/ dnd
  day_offset: number;
  channel: CadenceChannel;
  template: string;
};

type Props = {
  mode: "create" | "edit";
  cadenceId?: string;
  initial?: {
    name: string;
    description: string;
    active: boolean;
    steps: DraftStep[];
  };
};

let uidCounter = 0;
const nextUid = () => `s${Date.now()}-${uidCounter++}`;

function newStep(): DraftStep {
  return { uid: nextUid(), day_offset: 0, channel: "call", template: "" };
}

// ─── Linha de passo (sortable) ────────────────────────────────
function StepRow({
  step,
  index,
  onChange,
  onRemove,
}: {
  step: DraftStep;
  index: number;
  onChange: (uid: string, patch: Partial<DraftStep>) => void;
  onRemove: (uid: string) => void;
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: step.uid });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={cn(
        "flex items-start gap-3 rounded-lg border border-border bg-card p-3",
        isDragging && "opacity-60 shadow-md ring-1 ring-ring",
      )}
    >
      <button
        type="button"
        className="mt-2 cursor-grab touch-none text-muted-foreground hover:text-foreground active:cursor-grabbing"
        aria-label="Reordenar passo"
        {...attributes}
        {...listeners}
      >
        <GripVertical className="size-4" />
      </button>

      <span className="mt-1.5 grid size-6 shrink-0 place-items-center rounded-full bg-muted text-xs font-semibold text-muted-foreground">
        {index + 1}
      </span>

      <div className="grid flex-1 gap-3 sm:grid-cols-[7rem_9rem_1fr]">
        <div className="space-y-1">
          <Label className="text-xs text-muted-foreground">Dia (offset)</Label>
          <Input
            type="number"
            min={0}
            value={step.day_offset}
            onChange={(e) =>
              onChange(step.uid, {
                day_offset: Math.max(0, Number(e.target.value) || 0),
              })
            }
          />
        </div>

        <div className="space-y-1">
          <Label className="text-xs text-muted-foreground">Canal</Label>
          <select
            value={step.channel}
            onChange={(e) =>
              onChange(step.uid, { channel: e.target.value as CadenceChannel })
            }
            className="flex h-9 w-full rounded-md border border-input bg-card px-3 py-1 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {CHANNEL_ORDER.map((c) => (
              <option key={c} value={c}>
                {CHANNEL_META[c].label}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1">
          <Label className="text-xs text-muted-foreground">
            Template / instrução
          </Label>
          <Input
            value={step.template}
            placeholder="Ex.: Ligar e apresentar a proposta"
            onChange={(e) => onChange(step.uid, { template: e.target.value })}
          />
        </div>
      </div>

      <Button
        type="button"
        variant="ghost"
        size="icon"
        className="mt-5 shrink-0 text-muted-foreground hover:text-danger"
        onClick={() => onRemove(step.uid)}
        aria-label="Remover passo"
      >
        <Trash2 className="size-4" />
      </Button>
    </div>
  );
}

// ─── Builder ──────────────────────────────────────────────────
export function CadenceBuilder({ mode, cadenceId, initial }: Props) {
  const router = useRouter();
  const [name, setName] = React.useState(initial?.name ?? "");
  const [description, setDescription] = React.useState(
    initial?.description ?? "",
  );
  const [active, setActive] = React.useState(initial?.active ?? true);
  const [steps, setSteps] = React.useState<DraftStep[]>(
    initial?.steps?.length ? initial.steps : [newStep()],
  );
  const [error, setError] = React.useState<string | null>(null);
  const [pending, startTransition] = React.useTransition();

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    }),
  );

  function handleDragEnd(event: DragEndEvent) {
    const { active: a, over } = event;
    if (!over || a.id === over.id) return;
    setSteps((prev) => {
      const oldIndex = prev.findIndex((s) => s.uid === a.id);
      const newIndex = prev.findIndex((s) => s.uid === over.id);
      if (oldIndex < 0 || newIndex < 0) return prev;
      return arrayMove(prev, oldIndex, newIndex);
    });
  }

  function patchStep(uid: string, patch: Partial<DraftStep>) {
    setSteps((prev) =>
      prev.map((s) => (s.uid === uid ? { ...s, ...patch } : s)),
    );
  }
  function removeStep(uid: string) {
    setSteps((prev) => prev.filter((s) => s.uid !== uid));
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!name.trim()) {
      setError("Dê um nome à cadência.");
      return;
    }

    const fd = new FormData();
    fd.set("name", name.trim());
    fd.set("description", description.trim());
    if (active) fd.set("active", "on");
    // A ordem do array já reflete a position (re-indexada no servidor).
    fd.set(
      "steps",
      JSON.stringify(
        steps.map((s) => ({
          day_offset: s.day_offset,
          channel: s.channel,
          template: s.template,
        })),
      ),
    );

    startTransition(async () => {
      const result: ActionResult =
        mode === "create"
          ? await createCadence(fd)
          : await updateCadence(cadenceId!, fd);

      if (!result.ok) {
        setError(result.error);
        return;
      }
      router.push("/cadencias");
      router.refresh();
    });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor="name">Nome da cadência</Label>
          <Input
            id="name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Ex.: Prospecção Outbound — 5 toques"
            required
          />
        </div>
        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor="description">Descrição (opcional)</Label>
          <Input
            id="description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Quando usar esta cadência"
          />
        </div>
        <label className="flex items-center gap-2 text-sm font-medium">
          <input
            type="checkbox"
            checked={active}
            onChange={(e) => setActive(e.target.checked)}
            className="size-4 rounded border-input accent-primary"
          />
          Cadência ativa
        </label>
      </div>

      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold">Passos</h2>
            <p className="text-xs text-muted-foreground">
              Arraste pela alça para reordenar. A ordem define a sequência.
            </p>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setSteps((prev) => [...prev, newStep()])}
          >
            <Plus className="size-4" /> Adicionar passo
          </Button>
        </div>

        {steps.length === 0 ? (
          <p className="rounded-lg border border-dashed border-border py-8 text-center text-sm text-muted-foreground">
            Nenhum passo. Adicione ao menos um.
          </p>
        ) : (
          <DndContext
            sensors={sensors}
            collisionDetection={closestCenter}
            onDragEnd={handleDragEnd}
          >
            <SortableContext
              items={steps.map((s) => s.uid)}
              strategy={verticalListSortingStrategy}
            >
              <div className="space-y-2">
                {steps.map((s, i) => (
                  <StepRow
                    key={s.uid}
                    step={s}
                    index={i}
                    onChange={patchStep}
                    onRemove={removeStep}
                  />
                ))}
              </div>
            </SortableContext>
          </DndContext>
        )}
      </div>

      {error && (
        <p
          aria-live="polite"
          className="rounded-md bg-danger/10 px-3 py-2 text-sm text-danger"
        >
          {error}
        </p>
      )}

      <div className="flex items-center gap-3">
        <Button type="submit" disabled={pending}>
          {pending && <Loader2 className="size-4 animate-spin" />}
          {mode === "create" ? "Criar cadência" : "Salvar alterações"}
        </Button>
        <Button
          type="button"
          variant="ghost"
          onClick={() => router.push("/cadencias")}
          disabled={pending}
        >
          Cancelar
        </Button>
      </div>
    </form>
  );
}
