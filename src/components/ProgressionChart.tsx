import { useMemo } from "react";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { BarChart3 } from "lucide-react";
import {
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
    <Card className={cn("overflow-hidden border-border", className)}>
      <div className="px-6 py-4 border-b border-border bg-muted/30">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <BarChart3 className="w-4.5 h-4.5 text-muted-foreground" />
            <div>
              <h3 className="font-semibold text-foreground">Progression</h3>
              <p className="text-xs text-muted-foreground">7 derniers jours</p>
            </div>
          </div>
          <div className="text-right shrink-0">
            <p className={`text-base font-bold ${totalGain > 0 ? "text-success" : "text-muted-foreground"}`}>
              +{totalGain}€
            </p>
            <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-medium">Total</p>
          </div>
        </div>
      </div>

      <div className="px-6 py-4">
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
      </div>
    </Card>
  );
}
