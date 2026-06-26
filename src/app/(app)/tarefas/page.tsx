import { CheckCircle2, AlertTriangle, Sun, CalendarClock } from "lucide-react";
import { requireProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { Badge } from "@/components/ui/badge";
import { TaskItem, type TaskItemData } from "@/components/cadences/task-item";

export const metadata = { title: "Hoje" };

type Group = {
  key: "atrasadas" | "hoje" | "proximas";
  title: string;
  icon: typeof Sun;
  tone: "danger" | "warning" | "default";
  hint: string;
};

const GROUPS: Group[] = [
  {
    key: "atrasadas",
    title: "Atrasadas",
    icon: AlertTriangle,
    tone: "danger",
    hint: "Venceram e seguem pendentes",
  },
  {
    key: "hoje",
    title: "Hoje",
    icon: Sun,
    tone: "warning",
    hint: "Vencem ainda hoje",
  },
  {
    key: "proximas",
    title: "Próximas",
    icon: CalendarClock,
    tone: "default",
    hint: "A partir de amanhã",
  },
];

export default async function TarefasPage() {
  const profile = await requireProfile();
  const isGestor = profile.role === "gestor";
  const supabase = await createClient();

  const now = new Date();
  const startToday = new Date(now);
  startToday.setHours(0, 0, 0, 0);
  const endToday = new Date(now);
  endToday.setHours(23, 59, 59, 999);

  let tasks: TaskItemData[] = [];
  try {
    // RLS escopa: SDR vê as próprias tarefas; gestor vê todas.
    const { data } = await supabase
      .from("tasks")
      .select(
        "id, title, channel, due_at, notes, lead:leads(id, name, company), assignee:profiles(full_name)",
      )
      .eq("status", "pendente")
      .order("due_at", { ascending: true, nullsFirst: false });
    tasks = (data ?? []) as unknown as TaskItemData[];
  } catch {
    tasks = [];
  }

  // Agrupa por vencimento: anterior a hoje = atrasada; dentro de hoje = hoje;
  // depois de hoje (ou sem prazo) = próximas.
  const grouped: Record<Group["key"], TaskItemData[]> = {
    atrasadas: [],
    hoje: [],
    proximas: [],
  };
  for (const t of tasks) {
    if (!t.due_at) {
      grouped.proximas.push(t);
      continue;
    }
    const due = new Date(t.due_at);
    if (due < startToday) grouped.atrasadas.push(t);
    else if (due <= endToday) grouped.hoje.push(t);
    else grouped.proximas.push(t);
  }

  const total = tasks.length;

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Hoje</h1>
          <p className="text-sm text-muted-foreground">
            {isGestor
              ? "Fila de tarefas pendentes de toda a equipe."
              : "Sua fila de tarefas pendentes, por prioridade."}
          </p>
        </div>
        <Badge variant={total > 0 ? "warning" : "success"}>
          {total} {total === 1 ? "pendente" : "pendentes"}
        </Badge>
      </div>

      {total === 0 ? (
        <div className="grid place-items-center rounded-xl border border-dashed border-border bg-card py-16 text-center">
          <span className="grid size-12 place-items-center rounded-full bg-success/10 text-success">
            <CheckCircle2 className="size-6" />
          </span>
          <p className="mt-4 text-sm font-medium">Fila zerada</p>
          <p className="mt-1 max-w-sm text-sm text-muted-foreground">
            Nenhuma tarefa pendente. Bom trabalho!
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {GROUPS.map((group) => {
            const items = grouped[group.key];
            if (items.length === 0) return null;
            const Icon = group.icon;
            return (
              <section key={group.key} className="space-y-2">
                <div className="flex items-center gap-2">
                  <Icon
                    className={
                      group.tone === "danger"
                        ? "size-4 text-danger"
                        : group.tone === "warning"
                          ? "size-4 text-warning"
                          : "size-4 text-muted-foreground"
                    }
                  />
                  <h2 className="text-sm font-semibold">{group.title}</h2>
                  <Badge variant={group.tone === "default" ? "default" : group.tone}>
                    {items.length}
                  </Badge>
                  <span className="text-xs text-muted-foreground">
                    {group.hint}
                  </span>
                </div>
                <div className="space-y-2">
                  {items.map((t) => (
                    <TaskItem
                      key={t.id}
                      task={t}
                      showAssignee={isGestor}
                      tone={group.tone}
                    />
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
