import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { TrendingUp } from "lucide-react";
import {
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
} from "recharts";

export type PerformancePoint = {
  label: string;
  value: number;
};

export function PerformanceWidget({
  todayGain,
  series,
  className,
}: {
  todayGain: number;
  series: PerformancePoint[];
  className?: string;
}) {
  const data = series.map((p) => ({ ...p, value: Math.max(0, p.value ?? 0) }));

  return (
    <Card className={cn("rounded-2xl p-5 border border-border bg-card", className)}>
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center shrink-0">
              <TrendingUp className="w-5 h-5 text-primary" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-foreground">Performance</p>
              <p className="text-xs text-muted-foreground">Impact estimé des actions réalisées</p>
            </div>
          </div>
        </div>

        <div className="text-right shrink-0">
          <p className="text-xs text-muted-foreground">Gain potentiel du jour</p>
          <p className="text-lg font-bold text-foreground">+{todayGain}€</p>
        </div>
      </div>

      <div className="mt-4 h-16">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{ top: 4, right: 6, left: 0, bottom: 0 }}>
            <XAxis
              dataKey="label"
              tickLine={false}
              axisLine={false}
              interval="preserveStartEnd"
              tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }}
            />
            <Tooltip
              cursor={{ stroke: "hsl(var(--border))" }}
              contentStyle={{
                background: "hsl(var(--card))",
                border: "1px solid hsl(var(--border))",
                borderRadius: 12,
                fontSize: 12,
              }}
              labelStyle={{ color: "hsl(var(--muted-foreground))" }}
              formatter={(value: any) => [`+${value}€`, "Gain"]}
            />
            <Line
              type="monotone"
              dataKey="value"
              stroke="hsl(var(--primary))"
              strokeWidth={2}
              dot={false}
              activeDot={{ r: 3, stroke: "hsl(var(--primary))", fill: "hsl(var(--background))" }}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </Card>
  );
}
