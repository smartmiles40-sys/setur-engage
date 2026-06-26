"use client";

/** Filtro de período do log de ligações — sincroniza com a URL (?period=). */

import * as React from "react";
import { useRouter, usePathname, useSearchParams } from "next/navigation";
import { cn } from "@/lib/utils";

export const PERIODS = [
  { value: "today", label: "Hoje" },
  { value: "7d", label: "7 dias" },
  { value: "30d", label: "30 dias" },
  { value: "all", label: "Tudo" },
] as const;

export type PeriodValue = (typeof PERIODS)[number]["value"];

export function PeriodFilter({ current }: { current: PeriodValue }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [pending, startTransition] = React.useTransition();

  function setPeriod(value: PeriodValue) {
    const next = new URLSearchParams(params.toString());
    if (value === "7d") next.delete("period");
    else next.set("period", value);
    const qs = next.toString();
    startTransition(() => {
      router.replace(qs ? `${pathname}?${qs}` : pathname);
    });
  }

  return (
    <div
      className={cn(
        "inline-flex items-center gap-1 rounded-lg border border-border bg-card p-1",
        pending && "opacity-70",
      )}
    >
      {PERIODS.map((p) => {
        const active = p.value === current;
        return (
          <button
            key={p.value}
            onClick={() => setPeriod(p.value)}
            className={cn(
              "rounded-md px-3 py-1 text-sm font-medium transition-colors",
              active
                ? "bg-primary text-primary-foreground shadow-sm"
                : "text-muted-foreground hover:bg-accent",
            )}
          >
            {p.label}
          </button>
        );
      })}
    </div>
  );
}
