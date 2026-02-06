import { useMemo } from "react";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { BarChart3 } from "lucide-react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

export interface ProgressionPoint {
  label: string;
  value: number;
}

interface ProgressionChartProps {
  series: ProgressionPoint[];
  className?: string;
}

export function ProgressionChart({ series, className }: ProgressionChartProps) {
  const data = useMemo(
    () => series.map((p) => ({ ...p, value: Math.max(0, p.value ?? 0) })),
    [series],
  );

  const totalGain = useMemo(() => data.reduce((sum, d) => sum + d.value, 0), [data]);

  return (
    <Card className={cn("rounded-xl border border-border bg-card p-4", className)}>
      {/* Header */}
      <div className="flex items-center justify-between gap-3 mb-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
            <BarChart3 className="w-4 h-4 text-primary" />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-foreground leading-tight">Progression</p>
            <p className="text-[11px] text-muted-foreground">7 derniers jours</p>
          </div>
        </div>
        <div className="text-right shrink-0">
          <p className={`text-base font-bold ${totalGain > 0 ? "text-success" : "text-muted-foreground"}`}>
            +{totalGain}€
          </p>
          <p className="text-[10px] uppercase tracking-wide text-muted-foreground">Total</p>
        </div>
      </div>

      {/* Chart */}
      <div className="h-24">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 2, right: 0, left: -20, bottom: 0 }}>
            <XAxis
              dataKey="label"
              tickLine={false}
              axisLine={false}
              tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }}
            />
            <YAxis hide />
            <Tooltip
              cursor={{ fill: "hsl(var(--accent))", radius: 4 }}
              contentStyle={{
                background: "hsl(var(--card))",
                border: "1px solid hsl(var(--border))",
                borderRadius: 10,
                fontSize: 12,
                padding: "6px 10px",
              }}
              labelStyle={{ color: "hsl(var(--muted-foreground))" }}
              formatter={(value: any) => [`+${value}€`, "Gain"]}
            />
            <Bar
              dataKey="value"
              radius={[4, 4, 0, 0]}
              fill="hsl(var(--primary))"
              fillOpacity={0.8}
              maxBarSize={28}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </Card>
  );
}
