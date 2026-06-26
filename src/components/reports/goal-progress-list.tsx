"use client";

import { Avatar } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";

export type GoalProgressDatum = {
  id: string;
  name: string;
  /** Atividades realizadas no mês. */
  done: number;
  /** Meta mensal de atividades. */
  goal: number;
};

export function GoalProgressList({ data }: { data: GoalProgressDatum[] }) {
  if (data.length === 0) {
    return (
      <p className="py-10 text-center text-sm text-muted-foreground">
        Nenhum SDR cadastrado.
      </p>
    );
  }

  return (
    <ul className="space-y-5">
      {data.map((sdr) => {
        const pct =
          sdr.goal > 0 ? Math.min(100, Math.round((sdr.done / sdr.goal) * 100)) : 0;
        const tone =
          pct >= 100
            ? "bg-success"
            : pct >= 60
              ? "bg-primary"
              : pct >= 30
                ? "bg-warning"
                : "bg-danger";

        return (
          <li key={sdr.id} className="space-y-2">
            <div className="flex items-center gap-2.5">
              <Avatar name={sdr.name} className="size-7" />
              <span className="min-w-0 flex-1 truncate text-sm font-medium">
                {sdr.name}
              </span>
              <span className="shrink-0 text-sm tabular-nums text-muted-foreground">
                <span className="font-semibold text-foreground">{sdr.done}</span>
                {sdr.goal > 0 ? ` / ${sdr.goal}` : ""}
              </span>
              <span
                className={cn(
                  "w-11 shrink-0 text-right text-xs font-semibold tabular-nums",
                  pct >= 100 ? "text-success" : "text-muted-foreground",
                )}
              >
                {sdr.goal > 0 ? `${pct}%` : "—"}
              </span>
            </div>
            <div
              className="h-2 w-full overflow-hidden rounded-full bg-muted"
              role="progressbar"
              aria-valuenow={pct}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label={`Meta de ${sdr.name}`}
            >
              <div
                className={cn("h-full rounded-full transition-all", tone)}
                style={{ width: `${pct}%` }}
              />
            </div>
          </li>
        );
      })}
    </ul>
  );
}
