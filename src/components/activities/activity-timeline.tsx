import {
  Phone,
  MessageCircle,
  StickyNote,
  CheckSquare,
  ArrowRightLeft,
  Mail,
  Activity as ActivityIcon,
  type LucideIcon,
} from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";
import type { ActivityType } from "@/lib/database.types";

type TimelineRow = {
  id: string;
  type: ActivityType;
  outcome: string | null;
  payload: Record<string, unknown>;
  created_at: string;
  user: { full_name: string | null } | null;
};

const META: Record<
  ActivityType,
  { label: string; icon: LucideIcon; tone: string }
> = {
  call: { label: "Ligação", icon: Phone, tone: "bg-primary/10 text-primary" },
  whatsapp: {
    label: "WhatsApp",
    icon: MessageCircle,
    tone: "bg-success/10 text-success",
  },
  note: {
    label: "Nota",
    icon: StickyNote,
    tone: "bg-warning/10 text-warning",
  },
  task: {
    label: "Tarefa",
    icon: CheckSquare,
    tone: "bg-muted text-muted-foreground",
  },
  stage_change: {
    label: "Mudança de estágio",
    icon: ArrowRightLeft,
    tone: "bg-primary/10 text-primary",
  },
  email: { label: "E-mail", icon: Mail, tone: "bg-muted text-muted-foreground" },
};

const dtf = new Intl.DateTimeFormat("pt-BR", {
  day: "2-digit",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
});

function relativeOrDate(iso: string) {
  const d = new Date(iso);
  const diff = Date.now() - d.getTime();
  const min = Math.round(diff / 60000);
  if (min < 1) return "agora";
  if (min < 60) return `há ${min} min`;
  const h = Math.round(min / 60);
  if (h < 24) return `há ${h} h`;
  return dtf.format(d);
}

/**
 * Timeline reutilizável de atividades de um lead.
 * Server Component: busca activities ordenadas desc, ícone por tipo.
 */
export async function ActivityTimeline({ leadId }: { leadId: string }) {
  const supabase = await createClient();

  let rows: TimelineRow[] = [];
  try {
    const { data } = await supabase
      .from("activities")
      .select("id, type, outcome, payload, created_at, user:profiles(full_name)")
      .eq("lead_id", leadId)
      .order("created_at", { ascending: false })
      .limit(100);
    rows = (data ?? []) as unknown as TimelineRow[];
  } catch {
    rows = [];
  }

  if (rows.length === 0) {
    return (
      <div className="flex flex-col items-center gap-2 py-10 text-center">
        <span className="grid size-10 place-items-center rounded-full bg-muted text-muted-foreground">
          <ActivityIcon className="size-5" />
        </span>
        <p className="text-sm text-muted-foreground">
          Nenhuma atividade registrada ainda.
        </p>
      </div>
    );
  }

  return (
    <ol className="relative space-y-5 pl-2">
      {/* linha vertical */}
      <span
        aria-hidden
        className="absolute left-[1.4rem] top-2 bottom-2 w-px bg-border"
      />
      {rows.map((a) => {
        const meta = META[a.type] ?? META.note;
        const Icon = meta.icon;
        return (
          <li key={a.id} className="relative flex gap-4">
            <span
              className={cn(
                "z-10 grid size-9 shrink-0 place-items-center rounded-full ring-4 ring-card",
                meta.tone,
              )}
            >
              <Icon className="size-4" />
            </span>
            <div className="min-w-0 flex-1 pt-1">
              <div className="flex flex-wrap items-baseline justify-between gap-x-2">
                <p className="text-sm font-medium text-foreground">
                  {meta.label}
                  {a.outcome ? (
                    <span className="font-normal text-muted-foreground">
                      {" "}
                      — {a.outcome}
                    </span>
                  ) : null}
                </p>
                <time className="shrink-0 text-xs text-muted-foreground">
                  {relativeOrDate(a.created_at)}
                </time>
              </div>
              {renderBody(a)}
              <p className="mt-0.5 text-xs text-muted-foreground">
                {a.user?.full_name ?? "Sistema"}
              </p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}

function renderBody(a: TimelineRow) {
  const note = typeof a.payload?.note === "string" ? a.payload.note : null;
  const body = typeof a.payload?.body === "string" ? a.payload.body : null;
  const text = note ?? body;
  if (!text) return null;
  return (
    <p className="mt-1 whitespace-pre-wrap rounded-lg bg-muted/60 px-3 py-2 text-sm text-foreground">
      {text}
    </p>
  );
}
