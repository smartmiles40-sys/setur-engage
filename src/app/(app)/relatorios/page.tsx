import { Users, Phone, Activity as ActivityIcon, Trophy } from "lucide-react";
import { requireGestor } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { StatCard } from "@/components/app/stat-card";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  ActivitiesBySdrChart,
  type ActivitiesBySdrDatum,
} from "@/components/reports/activities-by-sdr-chart";
import {
  CallsPerDayChart,
  type CallsPerDayDatum,
} from "@/components/reports/calls-per-day-chart";
import {
  ConversionFunnelChart,
  type FunnelDatum,
} from "@/components/reports/conversion-funnel-chart";
import {
  GoalProgressList,
  type GoalProgressDatum,
} from "@/components/reports/goal-progress-list";
import { PeriodFilter } from "@/components/reports/period-filter";

export const metadata = { title: "Relatórios" };

const VALID_PERIODS = new Set([7, 30, 90]);

/** Primeiro nome para rótulos curtos no gráfico. */
function firstName(full: string | null): string {
  if (!full) return "—";
  return full.trim().split(/\s+/)[0] ?? full;
}

export default async function RelatoriosPage(props: {
  searchParams: Promise<{ period?: string }>;
}) {
  await requireGestor();
  const supabase = await createClient();

  const sp = await props.searchParams;
  const parsed = Number(sp.period);
  const period = VALID_PERIODS.has(parsed) ? parsed : 30;

  const now = new Date();
  const periodStart = new Date(now.getTime() - period * 86400000);
  const startMonth = new Date(now.getFullYear(), now.getMonth(), 1);

  // Janela de 14 dias para o gráfico de ligações por dia.
  const fourteenStart = new Date(now);
  fourteenStart.setHours(0, 0, 0, 0);
  fourteenStart.setDate(fourteenStart.getDate() - 13);

  // Defaults caso o banco ainda não esteja configurado/seedado.
  let leadsAtivos = 0;
  let ligacoesPeriodo = 0;
  let atividadesPeriodo = 0;
  let ganhosMes = 0;
  let activitiesBySdr: ActivitiesBySdrDatum[] = [];
  let callsPerDay: CallsPerDayDatum[] = [];
  let funnel: FunnelDatum[] = [];
  let goalProgress: GoalProgressDatum[] = [];

  try {
    const [
      leadsCount,
      callsCount,
      actsCount,
      wonCount,
      sdrs,
      periodActs,
      recentCalls,
      stages,
      leadsByStage,
      monthActs,
    ] = await Promise.all([
      // StatCard: leads ativos
      supabase
        .from("leads")
        .select("*", { count: "exact", head: true })
        .eq("status", "ativo"),
      // StatCard: ligações no período
      supabase
        .from("calls")
        .select("*", { count: "exact", head: true })
        .gte("created_at", periodStart.toISOString()),
      // StatCard: atividades no período
      supabase
        .from("activities")
        .select("*", { count: "exact", head: true })
        .gte("created_at", periodStart.toISOString()),
      // StatCard: negócios ganhos no mês
      supabase
        .from("leads")
        .select("*", { count: "exact", head: true })
        .eq("status", "ganho")
        .gte("updated_at", startMonth.toISOString()),
      // SDRs (para nomes + metas)
      supabase
        .from("profiles")
        .select("id, full_name, meta_mensal")
        .eq("role", "sdr")
        .eq("active", true),
      // Atividades do período (agregadas por user_id no JS)
      supabase
        .from("activities")
        .select("user_id")
        .gte("created_at", periodStart.toISOString()),
      // Ligações dos últimos 14 dias (agregadas por dia no JS)
      supabase
        .from("calls")
        .select("created_at")
        .gte("created_at", fourteenStart.toISOString()),
      // Estágios do funil (ordenados por position)
      supabase
        .from("stages")
        .select("id, name, position, color")
        .order("position", { ascending: true }),
      // Leads ativos com stage_id (contagem por estágio no JS)
      supabase.from("leads").select("stage_id").eq("status", "ativo"),
      // Atividades do mês corrente (progresso de meta por SDR)
      supabase
        .from("activities")
        .select("user_id")
        .gte("created_at", startMonth.toISOString()),
    ]);

    leadsAtivos = leadsCount.count ?? 0;
    ligacoesPeriodo = callsCount.count ?? 0;
    atividadesPeriodo = actsCount.count ?? 0;
    ganhosMes = wonCount.count ?? 0;

    const sdrRows = (sdrs.data ?? []) as {
      id: string;
      full_name: string | null;
      meta_mensal: number;
    }[];

    // --- Atividades por SDR (período) ---
    const periodCounts = new Map<string, number>();
    for (const row of (periodActs.data ?? []) as { user_id: string | null }[]) {
      if (!row.user_id) continue;
      periodCounts.set(row.user_id, (periodCounts.get(row.user_id) ?? 0) + 1);
    }
    activitiesBySdr = sdrRows
      .map((s) => ({
        name: firstName(s.full_name),
        total: periodCounts.get(s.id) ?? 0,
      }))
      .sort((a, b) => b.total - a.total);

    // --- Ligações por dia (14 dias) ---
    const dayCounts = new Map<string, number>();
    for (const row of (recentCalls.data ?? []) as { created_at: string }[]) {
      const key = row.created_at.slice(0, 10); // YYYY-MM-DD
      dayCounts.set(key, (dayCounts.get(key) ?? 0) + 1);
    }
    callsPerDay = Array.from({ length: 14 }, (_, i) => {
      const d = new Date(fourteenStart);
      d.setDate(d.getDate() + i);
      const iso = d.toISOString().slice(0, 10);
      const label = `${String(d.getDate()).padStart(2, "0")}/${String(
        d.getMonth() + 1,
      ).padStart(2, "0")}`;
      return { date: iso, label, total: dayCounts.get(iso) ?? 0 };
    });

    // --- Funil de conversão (leads ativos por estágio, por position) ---
    const stageRows = (stages.data ?? []) as {
      id: string;
      name: string;
      position: number;
      color: string | null;
    }[];
    const stageCounts = new Map<string, number>();
    for (const row of (leadsByStage.data ?? []) as {
      stage_id: string | null;
    }[]) {
      if (!row.stage_id) continue;
      stageCounts.set(row.stage_id, (stageCounts.get(row.stage_id) ?? 0) + 1);
    }
    funnel = stageRows.map((s) => ({
      name: s.name,
      total: stageCounts.get(s.id) ?? 0,
      color: s.color,
    }));

    // --- Progresso de meta por SDR (atividades do mês vs meta_mensal) ---
    const monthCounts = new Map<string, number>();
    for (const row of (monthActs.data ?? []) as { user_id: string | null }[]) {
      if (!row.user_id) continue;
      monthCounts.set(row.user_id, (monthCounts.get(row.user_id) ?? 0) + 1);
    }
    goalProgress = sdrRows
      .map((s) => ({
        id: s.id,
        name: s.full_name ?? "SDR",
        done: monthCounts.get(s.id) ?? 0,
        goal: s.meta_mensal ?? 0,
      }))
      .sort((a, b) => {
        const ap = a.goal > 0 ? a.done / a.goal : 0;
        const bp = b.goal > 0 ? b.done / b.goal : 0;
        return bp - ap;
      });
  } catch {
    // Banco ainda não configurado — mostra estados vazios. Veja README (npm run seed).
  }

  const periodLabel = `últimos ${period} dias`;

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Relatórios</h1>
          <p className="text-sm text-muted-foreground">
            Visão de gestão da operação — {periodLabel}.
          </p>
        </div>
        <PeriodFilter value={period} />
      </div>

      {/* KPIs */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Leads ativos"
          value={leadsAtivos}
          icon={Users}
          tone="primary"
          hint="Toda a equipe"
        />
        <StatCard
          label="Ligações no período"
          value={ligacoesPeriodo}
          icon={Phone}
          tone="default"
          hint={periodLabel}
        />
        <StatCard
          label="Atividades no período"
          value={atividadesPeriodo}
          icon={ActivityIcon}
          tone="warning"
          hint={periodLabel}
        />
        <StatCard
          label="Negócios ganhos (mês)"
          value={ganhosMes}
          icon={Trophy}
          tone="success"
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Atividades por SDR */}
        <Card>
          <CardHeader>
            <CardTitle>Atividades por SDR</CardTitle>
            <CardDescription>Total de atividades no período.</CardDescription>
          </CardHeader>
          <CardContent>
            <ActivitiesBySdrChart data={activitiesBySdr} />
          </CardContent>
        </Card>

        {/* Ligações por dia */}
        <Card>
          <CardHeader>
            <CardTitle>Ligações por dia</CardTitle>
            <CardDescription>Volume diário nos últimos 14 dias.</CardDescription>
          </CardHeader>
          <CardContent>
            <CallsPerDayChart data={callsPerDay} />
          </CardContent>
        </Card>

        {/* Funil de conversão */}
        <Card>
          <CardHeader>
            <CardTitle>Funil de conversão</CardTitle>
            <CardDescription>
              Leads ativos por estágio do pipeline.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ConversionFunnelChart data={funnel} />
          </CardContent>
        </Card>

        {/* Progresso de meta por SDR */}
        <Card>
          <CardHeader>
            <CardTitle>Progresso de meta por SDR</CardTitle>
            <CardDescription>
              Atividades do mês vs. meta mensal.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <GoalProgressList data={goalProgress} />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
