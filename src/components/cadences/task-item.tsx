"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { Check, Loader2 } from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { TaskChannel } from "@/lib/database.types";
import { CHANNEL_META } from "./channel-meta";
import { completeTask } from "@/app/(app)/tarefas/actions";

export type TaskItemData = {
  id: string;
  title: string;
  channel: TaskChannel;
  due_at: string | null;
  notes: string | null;
  lead: { id: string; name: string; company: string | null } | null;
  assignee: { full_name: string | null } | null;
};

const FALLBACK_META = CHANNEL_META.task;

export function TaskItem({
  task,
  showAssignee,
  tone,
}: {
  task: TaskItemData;
  showAssignee: boolean;
  tone: "danger" | "warning" | "default";
}) {
  const router = useRouter();
  const [error, setError] = React.useState<string | null>(null);
  const [pending, startTransition] = React.useTransition();

  const meta =
    task.channel in CHANNEL_META
      ? CHANNEL_META[task.channel as keyof typeof CHANNEL_META]
      : FALLBACK_META;
  const Icon = meta.icon;

  function onComplete() {
    setError(null);
    startTransition(async () => {
      const result = await completeTask(task.id);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      router.refresh();
    });
  }

  const dueLabel = task.due_at
    ? format(new Date(task.due_at), "dd MMM · HH:mm", { locale: ptBR })
    : "Sem prazo";

  return (
    <div
      className={cn(
        "flex items-start gap-3 rounded-lg border border-border bg-card p-3 transition-colors",
        pending && "opacity-60",
      )}
    >
      <span
        className={cn(
          "mt-0.5 grid size-9 shrink-0 place-items-center rounded-lg bg-muted",
          meta.tone,
        )}
      >
        <Icon className="size-4" />
      </span>

      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <p className="truncate text-sm font-medium">{task.title}</p>
          <Badge variant="outline" className="shrink-0">
            {meta.label}
          </Badge>
        </div>
        <p className="truncate text-xs text-muted-foreground">
          {task.lead?.name ?? "Lead removido"}
          {task.lead?.company ? ` · ${task.lead.company}` : ""}
        </p>
        <div className="mt-1 flex flex-wrap items-center gap-2">
          <Badge
            variant={
              tone === "danger"
                ? "danger"
                : tone === "warning"
                  ? "warning"
                  : "default"
            }
          >
            {dueLabel}
          </Badge>
          {showAssignee && task.assignee?.full_name && (
            <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <Avatar name={task.assignee.full_name} className="size-5" />
              {task.assignee.full_name}
            </span>
          )}
        </div>
        {error && (
          <p aria-live="polite" className="mt-1 text-xs text-danger">
            {error}
          </p>
        )}
      </div>

      <Button
        variant="outline"
        size="sm"
        onClick={onComplete}
        disabled={pending}
        className="shrink-0"
      >
        {pending ? (
          <Loader2 className="size-4 animate-spin" />
        ) : (
          <Check className="size-4" />
        )}
        Concluir
      </Button>
    </div>
  );
}
