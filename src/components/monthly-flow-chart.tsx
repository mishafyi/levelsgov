"use client";

import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";
import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";

const config = {
  hires: { label: "Hires", color: "var(--chart-2)" },
  departures: { label: "Departures", color: "var(--chart-1)" },
} satisfies ChartConfig;

const monthLabel = new Intl.DateTimeFormat("en-US", { month: "short", year: "2-digit", timeZone: "UTC" });
const thousands = new Intl.NumberFormat("en-US", { notation: "compact" });

export function MonthlyFlowChart({ rows }: { rows: { month: string; hires: number; departures: number }[] }): React.JSX.Element {
  const data = rows.map((r) => ({
    ...r,
    label: monthLabel.format(new Date(Date.UTC(Number(r.month.slice(0, 4)), Number(r.month.slice(4, 6)) - 1, 1))),
  }));
  return (
    <ChartContainer config={config} className="aspect-auto h-72 w-full">
      <BarChart data={data} accessibilityLayer>
        <CartesianGrid vertical={false} />
        <XAxis dataKey="label" tickLine={false} axisLine={false} minTickGap={12} />
        <YAxis tickLine={false} axisLine={false} width={44} tickFormatter={(v: number) => thousands.format(v)} />
        <ChartTooltip content={<ChartTooltipContent />} />
        <ChartLegend content={<ChartLegendContent />} />
        <Bar dataKey="hires" fill="var(--color-hires)" radius={2} />
        <Bar dataKey="departures" fill="var(--color-departures)" radius={2} />
      </BarChart>
    </ChartContainer>
  );
}
