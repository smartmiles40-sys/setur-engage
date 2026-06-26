import { Phone, PhoneOff } from "lucide-react";
import { requireProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Avatar } from "@/components/ui/avatar";
import { StatCard } from "@/components/app/stat-card";
import { QuickDial } from "@/components/telephony/quick-dial";
import {
  PeriodFilter,
  type PeriodValue,
} from "@/components/telephony/period-filter";
import {
  DISPOSITION_META,
  formatDuration,
} from "@/components/telephony/dispositions";
import type { CallDisposition } from "@/lib/database.types";

export const metadata = { title: "Telefonia" };
export const dynamic = "force-dynamic";

type CallRow = {
  id: string;
  provider: string;
  direction: string;
  duration_seconds: number;
  recording_url: string | null;
  disposition: CallDisposition | null;
  notes: string | null;
  started_at: string | null;
  created_at: string;
  lead: { id: string; name: string; phone: string | null } | null;
  user: { full_name: string | null } | null;
};

function periodStart(period: PeriodValue): Date | null {
  const now = new Date();
  switch (period) {
    case "today": {
      const d = new Date(now);
      d.setHours(0, 0, 0, 0);
      return d;
    }
    case "7d":
      return new Date(now.getTime() - 7 * 86400000);
    case "30d":
      return new Date(now.getTime() - 30 * 86400000);
    case "all":
      return null;
  }
}

function normalizePeriod(v: string | string[] | undefined): PeriodValue {
  const val = Array.isArray(v) ? v[0] : v;
  if (val === "today" || val === "30d" || val === "all") return val;
  return "7d";
}

export default async function TelefoniaPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const profile = await requireProfile();
  const isGestor = profile.role === "gestor";
  const sp = await searchParams;
  const period = normalizePeriod(sp.period);
  const since = periodStart(period);

  const supabase = await createClient();

  let calls: CallRow[] = [];
  let total = 0;
  let answered = 0;
  let totalDuration = 0;

  try {
    let query = supabase
      .from("calls")
      .select(
        "id, provider, direction, duration_seconds, recording_url, disposition, notes, started_at, created_at, lead:leads(id, name, phone), user:profiles(full_name)",
      )
      .order("created_at", { ascending: false })
      .limit(100);
    if (since) query = query.gte("created_at", since.toISOString());

    const { data } = await query;
    calls = (data ?? []) as unknown as CallRow[];

    total = calls.length;
    for (const c of calls) {
      totalDuration += c.duration_seconds ?? 0;
      if (c.disposition === "atendeu" || c.disposition === "agendou") {
        answered += 1;
      }
    }
  } catch {
    // Banco ainda não configurado — mostra vazio. Veja README (npm run seed).
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      {/* Cabeçalho + discador avulso */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Telefonia</h1>
          <p className="text-sm text-muted-foreground">
            {isGestor
              ? "Ligações de toda a equipe."
              : "Seu histórico de ligações."}
          </p>
        </div>
        <QuickDial />
      </div>

      {/* Métricas do período */}
      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="Ligações" value={total} icon={Phone} tone="primary" />
        <StatCard
          label="Atendidas / agendadas"
          value={answered}
          icon={Phone}
          tone="success"
        />
        <StatCard
          label="Tempo total"
          value={formatDuration(totalDuration)}
          icon={Phone}
          tone="default"
        />
      </div>

      {/* Log */}
      <Card>
        <CardHeader className="flex-row items-center justify-between gap-3">
          <CardTitle>Log de ligações</CardTitle>
          <PeriodFilter current={period} />
        </CardHeader>
        <CardContent className="space-y-2">
          {calls.length === 0 ? (
            <div className="flex flex-col items-center gap-2 py-12 text-center">
              <span className="grid size-12 place-items-center rounded-full bg-muted text-muted-foreground">
                <PhoneOff className="size-5" />
              </span>
              <p className="text-sm text-muted-foreground">
                Nenhuma ligação no período.
              </p>
            </div>
          ) : (
            calls.map((c) => <CallLogRow key={c.id} call={c} showUser={isGestor} />)
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function CallLogRow({
  call,
  showUser,
}: {
  call: CallRow;
  showUser: boolean;
}) {
  const meta = call.disposition ? DISPOSITION_META[call.disposition] : null;
  const when = call.started_at ?? call.created_at;
  const dt = when ? new Date(when) : null;

  return (
    <div className="flex flex-col gap-3 rounded-lg border border-border p-3 sm:flex-row sm:items-center">
      {/* Ícone direção */}
      <span className="hidden size-9 shrink-0 place-items-center rounded-full bg-muted text-muted-foreground sm:grid">
        <Phone className="size-4" />
      </span>

      {/* Lead + meta */}
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium">
          {call.lead?.name ?? "Número avulso"}
          {call.lead?.phone ? (
            <span className="ml-2 font-normal text-muted-foreground">
              {call.lead.phone}
            </span>
          ) : null}
        </p>
        <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
          {dt && (
            <span>
              {dt.toLocaleString("pt-BR", {
                day: "2-digit",
                month: "short",
                hour: "2-digit",
                minute: "2-digit",
              })}
            </span>
          )}
          <span>·</span>
          <span className="tabular-nums">
            {formatDuration(call.duration_seconds ?? 0)}
          </span>
          {showUser && call.user?.full_name && (
            <>
              <span>·</span>
              <span className="inline-flex items-center gap-1">
                <Avatar name={call.user.full_name} className="size-4" />
                {call.user.full_name}
              </span>
            </>
          )}
        </p>
        {call.notes && (
          <p className="mt-1 truncate text-xs text-muted-foreground">
            “{call.notes}”
          </p>
        )}
      </div>

      {/* Disposição */}
      {meta && (
        <Badge variant={meta.tone} className="shrink-0">
          {meta.label}
        </Badge>
      )}

      {/* Player de gravação */}
      {call.recording_url && (
        <audio
          controls
          preload="none"
          src={call.recording_url}
          className="h-9 w-full sm:w-56"
        />
      )}
    </div>
  );
}
