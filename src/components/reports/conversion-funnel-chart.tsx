"use client";

import {
  Bar,
  BarChart,
  Cell,
  LabelList,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

export type FunnelDatum = {
  name: string;
  total: number;
  /** Cor do estágio (vinda de stages.color) — fallback para violeta. */
  color?: string | null;
};

const PRIMARY = "#7c3aed";

export function ConversionFunnelChart({ data }: { data: FunnelDatum[] }) {
  if (data.length === 0) {
    return (
      <div className="grid h-[300px] place-items-center text-sm text-muted-foreground">
        Nenhum estágio configurado.
      </div>
    );
  }

  // Altura proporcional ao número de estágios (mín. 300).
  const height = Math.max(300, data.length * 48);

  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart
        layout="vertical"
        data={data}
        margin={{ top: 4, right: 32, left: 8, bottom: 4 }}
        barCategoryGap="22%"
      >
        <XAxis type="number" hide allowDecimals={false} />
        <YAxis
          type="category"
          dataKey="name"
          tickLine={false}
          axisLine={false}
          width={132}
          tick={{ fill: "var(--color-foreground)", fontSize: 12 }}
        />
        <Tooltip
          cursor={{ fill: "var(--color-accent)" }}
          contentStyle={tooltipStyle}
          labelStyle={{ color: "var(--color-foreground)", fontWeight: 600 }}
          formatter={(value) => [value as number, "Leads"]}
        />
        <Bar dataKey="total" radius={[0, 6, 6, 0]} maxBarSize={36}>
          {data.map((d, i) => (
            <Cell key={i} fill={d.color || PRIMARY} />
          ))}
          <LabelList
            dataKey="total"
            position="right"
            fill="var(--color-muted-foreground)"
            style={{ fontSize: 12, fontWeight: 600 }}
          />
        </Bar>
      </BarChart>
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
