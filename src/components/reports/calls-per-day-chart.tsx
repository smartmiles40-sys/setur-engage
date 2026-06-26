"use client";

import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

export type CallsPerDayDatum = {
  /** Rótulo curto do dia, ex.: "12/06". */
  label: string;
  /** Data ISO (para tooltip detalhado, se quiser). */
  date: string;
  total: number;
};

const PRIMARY = "var(--color-primary)";

export function CallsPerDayChart({ data }: { data: CallsPerDayDatum[] }) {
  const hasData = data.some((d) => d.total > 0);
  if (!hasData) {
    return (
      <div className="grid h-[260px] place-items-center text-sm text-muted-foreground">
        Sem ligações no período.
      </div>
    );
  }

  return (
    <ResponsiveContainer width="100%" height={260}>
      <AreaChart data={data} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
        <defs>
          <linearGradient id="callsFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={PRIMARY} stopOpacity={0.28} />
            <stop offset="100%" stopColor={PRIMARY} stopOpacity={0.02} />
          </linearGradient>
        </defs>
        <CartesianGrid
          vertical={false}
          stroke="var(--color-border)"
          strokeDasharray="3 3"
        />
        <XAxis
          dataKey="label"
          tickLine={false}
          axisLine={false}
          tick={{ fill: "var(--color-muted-foreground)", fontSize: 12 }}
          minTickGap={16}
        />
        <YAxis
          allowDecimals={false}
          tickLine={false}
          axisLine={false}
          width={36}
          tick={{ fill: "var(--color-muted-foreground)", fontSize: 12 }}
        />
        <Tooltip
          cursor={{ stroke: "var(--color-border)" }}
          contentStyle={tooltipStyle}
          labelStyle={{ color: "var(--color-foreground)", fontWeight: 600 }}
          formatter={(value) => [value as number, "Ligações"]}
        />
        <Area
          type="monotone"
          dataKey="total"
          stroke={PRIMARY}
          strokeWidth={2}
          fill="url(#callsFill)"
          dot={false}
          activeDot={{ r: 4, fill: PRIMARY }}
        />
      </AreaChart>
    </ResponsiveContainer>
  );
}

const tooltipStyle: React.CSSProperties = {
  background: "var(--color-popover)",
  border: "1px solid var(--color-border)",
  borderRadius: 10,
  fontSize: 12,
  color: "var(--color-popover-foreground)",
  boxShadow: "0 4px 12px rgba(0,0,0,0.08)",
};
