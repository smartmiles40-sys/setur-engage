import {
  Users,
  CheckSquare,
  Phone,
  Trophy,
  MessageCircle,
  StickyNote,
  ArrowUpRight,
} from "lucide-react";
import { requireProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { StatCard } from "@/components/app/stat-card";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Avatar } from "@/components/ui/avatar";

export const metadata = { title: "Dashboard" };

type TodayTask = {
  id: string;
  title: string;
  channel: string;
  due_at: string | null;
  lead: { name: string; company: string | null } | null;
};
type RecentActivity = {
  id: string;
  type: string;
  outcome: string | null;
  created_at: string;
  lead: { name: string } | null;
  user: { full_name: string | null } | null;
};

const CHANNEL_LABEL: Record<string, string> = {
  call: "Ligação",
  whatsapp: "WhatsApp",
  task: "Tarefa",
  email: "E-mail",
};
const ACTIVITY_ICON: Record<string, typeof Phone> = {
  call: Phone,
  whatsapp: MessageCircle,
  note: StickyNote,
};

function timeOfDay() {
  const h = new Date().getHours();
  if (h < 12) return "Bom dia";
  if (h < 18) return "Boa tarde";
  return "Boa noite";
}

export default async function DashboardPage() {
  const profile = await requireProfile();
  const supabase = await createClient();
  const isGestor = profile.role === "gestor";

  const now = new Date();
  const startToday = new Date(now);
  startToday.setHours(0, 0, 0, 0);
  const endToday = new Date(now);
  endToday.setHours(23, 59, 59, 999);
  const startMonth = new Date(now.getFullYear(), now.getMonth(), 1);
  const sevenDaysAgo = new Date(now.getTime() - 7 * 86400000);

  // RLS escopa automaticamente: SDR vê o próprio, Gestor vê tudo.
  let leadsAtivos = 0;
  let tarefasHoje = 0;
  let ligacoes7d = 0;
  let ganhosMes = 0;
  let todayTasks: TodayTask[] = [];
  let recent: RecentActivity[] = [];

  try {
    const [a, b, c, d, tasks, acts] = await Promise.all([
      supabase
        .from("leads")
        .select("*", { count: "exact", head: true })
        .eq("status", "ativo"),
      supabase
        .from("tasks")
        .select("*", { count: "exact", head: true })
        .eq("status", "pendente")
        .gte("due_at", startToday.toISOString())
        .lte("due_at", endToday.toISOString()),
      supabase
        .from("calls")
        .select("*", { count: "exact", head: true })
        .gte("created_at", sevenDaysAgo.toISOString()),
      supabase
        .from("leads")
        .select("*", { count: "exact", head: true })
        .eq("status", "ganho")
        .gte("updated_at", startMonth.toISOString()),
      supabase
        .from("tasks")
        .select("id, title, channel, due_at, lead:leads(name, company)")
        .eq("status", "pendente")
        .gte("due_at", startToday.toISOString())
        .lte("due_at", endToday.toISOString())
        .order("due_at")
        .limit(6),
      supabase
        .from("activities")
        .select(
          "id, type, outcome, created_at, lead:leads(name), user:profiles(full_name)",
        )
        .order("created_at", { ascending: false })
        .limit(7),
    ]);
    leadsAtivos = a.count ?? 0;
    tarefasHoje = b.count ?? 0;
    ligacoes7d = c.count ?? 0;
    ganhosMes = d.count ?? 0;
    todayTasks = (tasks.data ?? []) as unknown as TodayTask[];
    recent = (acts.data ?? []) as unknown as RecentActivity[];
  } catch {
    // Banco ainda não configurado — mostra zeros. Veja README (npm run seed).
  }

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">
          {timeOfDay()}, {profile.full_name?.split(" ")[0]} 👋
        </h1>
        <p className="text-sm text-muted-foreground">
          {isGestor
            ? "Visão geral da operação comercial."
            : "Aqui está o resumo do seu dia."}
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Leads ativos"
          value={leadsAtivos}
          icon={Users}
          tone="primary"
          hint={isGestor ? "Toda a equipe" : "Seus leads"}
        />
        <StatCard
          label="Tarefas para hoje"
          value={tarefasHoje}
          icon={CheckSquare}
          tone="warning"
        />
        <StatCard
          label="Ligações (7 dias)"
          value={ligacoes7d}
          icon={Phone}
          tone="default"
        />
        <StatCard
          label="Negócios ganhos (mês)"
          value={ganhosMes}
          icon={Trophy}
          tone="success"
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Tarefas de hoje */}
        <Card>
          <CardHeader className="flex-row items-center justify-between">
            <CardTitle>Hoje</CardTitle>
            <Badge variant="warning">{tarefasHoje} pendentes</Badge>
          </CardHeader>
          <CardContent className="space-y-1">
            {todayTasks.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted-foreground">
                Nenhuma tarefa para hoje. 🎉
              </p>
            ) : (
              todayTasks.map((t) => (
                <div
                  key={t.id}
                  className="flex items-center justify-between rounded-lg px-2 py-2 hover:bg-accent"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{t.title}</p>
                    <p className="truncate text-xs text-muted-foreground">
                      {t.lead?.name}
                      {t.lead?.company ? ` · ${t.lead.company}` : ""}
                    </p>
                  </div>
                  <Badge variant="outline">
                    {CHANNEL_LABEL[t.channel] ?? t.channel}
                  </Badge>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        {/* Atividade recente */}
        <Card>
          <CardHeader className="flex-row items-center justify-between">
            <CardTitle>Atividade recente</CardTitle>
            <ArrowUpRight className="size-4 text-muted-foreground" />
          </CardHeader>
          <CardContent className="space-y-3">
            {recent.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted-foreground">
                Sem atividades ainda.
              </p>
            ) : (
              recent.map((a) => {
                const Icon = ACTIVITY_ICON[a.type] ?? StickyNote;
                return (
                  <div key={a.id} className="flex items-center gap-3">
                    <span className="grid size-8 shrink-0 place-items-center rounded-full bg-muted text-muted-foreground">
                      <Icon className="size-4" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm">
                        <span className="font-medium">{a.lead?.name}</span>
                        {a.outcome ? ` — ${a.outcome}` : ""}
                      </p>
                      <p className="truncate text-xs text-muted-foreground">
                        {a.user?.full_name ?? "Sistema"}
                      </p>
                    </div>
                    {isGestor && a.user?.full_name && (
                      <Avatar name={a.user.full_name} className="size-6" />
                    )}
                  </div>
                );
              })
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
