import {
  Area,
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { ForecastHistoryPoint, ForecastPoint } from "../api/types";
import { formatINR, formatMonth, formatMonthLong } from "../lib/format";

interface ChartRow {
  month: string;
  balanceHistory: number | null;
  balanceForecast: number | null;
  band: [number, number] | null;
  compareForecast: number | null;
}

export default function ForecastChart({
  history,
  forecast,
  compareForecast,
}: {
  history: ForecastHistoryPoint[];
  forecast: ForecastPoint[];
  compareForecast?: ForecastPoint[];
}) {
  const trimmedHistory = history.slice(-9); // keep the chart legible

  const data: ChartRow[] = [
    ...trimmedHistory.map((h) => ({
      month: h.month,
      balanceHistory: h.balance,
      balanceForecast: null,
      band: null,
      compareForecast: null,
    })),
    ...forecast.map((f, i) => ({
      month: f.month,
      balanceHistory: null,
      balanceForecast: f.projected_balance,
      band: [f.projected_balance_lower, f.projected_balance_upper] as [number, number],
      compareForecast: compareForecast ? compareForecast[i]?.projected_balance ?? null : null,
    })),
  ];

  // Bridge the solid history line into the dashed forecast line at the join.
  if (trimmedHistory.length && forecast.length) {
    const joinIdx = trimmedHistory.length - 1;
    data[joinIdx].balanceForecast = data[joinIdx].balanceHistory;
    data[joinIdx].compareForecast = compareForecast ? data[joinIdx].balanceHistory : null;
  }

  const todayMonth = forecast[0]?.month;

  return (
    <div className="w-full h-72 sm:h-80">
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={data} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#12261F" strokeOpacity={0.08} vertical={false} />
          <XAxis
            dataKey="month"
            tickFormatter={formatMonth}
            tick={{ fontSize: 11, fill: "#12261F99" }}
            axisLine={{ stroke: "#12261F1a" }}
            tickLine={false}
          />
          <YAxis
            tickFormatter={(v) => formatINR(v, { compact: true })}
            tick={{ fontSize: 11, fill: "#12261F99" }}
            axisLine={false}
            tickLine={false}
            width={56}
          />
          <Tooltip content={<ForecastTooltip hasCompare={!!compareForecast} />} />
          {todayMonth && (
            <ReferenceLine
              x={todayMonth}
              stroke="#12261F"
              strokeOpacity={0.35}
              strokeDasharray="4 3"
              label={{ value: "Today", position: "insideTopRight", fontSize: 10, fill: "#12261F99" }}
            />
          )}
          <ReferenceLine y={0} stroke="#DC2626" strokeOpacity={0.35} />

          <Area
            dataKey="band"
            stroke="none"
            fill="#8CBF3F"
            fillOpacity={0.18}
            isAnimationActive={false}
          />
          <Line
            dataKey="balanceHistory"
            stroke="#1E5631"
            strokeWidth={2.25}
            dot={false}
            isAnimationActive={false}
          />
          <Line
            dataKey="balanceForecast"
            stroke="#1E5631"
            strokeWidth={2.25}
            strokeDasharray="6 4"
            dot={false}
            isAnimationActive={false}
          />
          {compareForecast && (
            <Line
              dataKey="compareForecast"
              stroke="#E8B23A"
              strokeWidth={2.25}
              strokeDasharray="6 4"
              dot={false}
              isAnimationActive={false}
            />
          )}
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}

function ForecastTooltip({
  active,
  payload,
  label,
  hasCompare,
}: {
  active?: boolean;
  payload?: { payload: ChartRow }[];
  label?: string;
  hasCompare: boolean;
}) {
  if (!active || !payload?.length) return null;
  const row = payload[0].payload;
  const value = row.balanceForecast ?? row.balanceHistory;
  const isForecast = row.balanceHistory === null;

  return (
    <div className="bg-white border border-ink/10 rounded-lg shadow-lg px-3 py-2 text-xs">
      <div className="font-semibold text-ink mb-1">{formatMonthLong(label ?? "")}</div>
      <div className="flex items-center justify-between gap-4">
        <span className="text-ink/55">{isForecast ? (hasCompare ? "Current path" : "Projected balance") : "Balance"}</span>
        <span className="font-semibold text-forest tabular-nums">{formatINR(value ?? 0)}</span>
      </div>
      {hasCompare && row.compareForecast !== null && (
        <div className="flex items-center justify-between gap-4 mt-0.5">
          <span className="text-ink/55">Simulated path</span>
          <span className="font-semibold text-gold tabular-nums">{formatINR(row.compareForecast)}</span>
        </div>
      )}
      {row.band && (
        <div className="flex items-center justify-between gap-4 mt-0.5 text-ink/40">
          <span>Confidence band</span>
          <span className="tabular-nums">
            {formatINR(row.band[0], { compact: true })} – {formatINR(row.band[1], { compact: true })}
          </span>
        </div>
      )}
    </div>
  );
}
