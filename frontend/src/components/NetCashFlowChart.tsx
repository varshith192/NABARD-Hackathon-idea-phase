import { Bar, CartesianGrid, Cell, ComposedChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { ForecastHistoryPoint, ForecastPoint } from "../api/types";
import { formatINR, formatMonth, formatMonthLong } from "../lib/format";

export default function NetCashFlowChart({
  history,
  forecast,
}: {
  history: ForecastHistoryPoint[];
  forecast: ForecastPoint[];
}) {
  const data = [
    ...history.slice(-9).map((h) => ({ month: h.month, value: h.net_cash_flow, isForecast: false })),
    ...forecast.map((f) => ({ month: f.month, value: f.net_cash_flow, isForecast: true })),
  ];

  return (
    <div className="w-full h-40">
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={data} margin={{ top: 4, right: 12, left: 0, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#12261F" strokeOpacity={0.08} vertical={false} />
          <XAxis
            dataKey="month"
            tickFormatter={formatMonth}
            tick={{ fontSize: 10, fill: "#12261F99" }}
            axisLine={{ stroke: "#12261F1a" }}
            tickLine={false}
          />
          <YAxis
            tickFormatter={(v) => formatINR(v, { compact: true })}
            tick={{ fontSize: 10, fill: "#12261F99" }}
            axisLine={false}
            tickLine={false}
            width={54}
          />
          <ReferenceLine y={0} stroke="#12261F" strokeOpacity={0.25} />
          <Tooltip content={<NetTooltip />} />
          <Bar dataKey="value" radius={[3, 3, 3, 3]} isAnimationActive={false}>
            {data.map((d, i) => (
              <Cell
                key={i}
                fill={d.value >= 0 ? "#1E5631" : "#DC2626"}
                fillOpacity={d.isForecast ? 0.45 : 0.9}
              />
            ))}
          </Bar>
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}

function NetTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: { payload: { value: number; isForecast: boolean } }[];
  label?: string;
}) {
  if (!active || !payload?.length) return null;
  const row = payload[0].payload;
  return (
    <div className="bg-white border border-ink/10 rounded-lg shadow-lg px-3 py-2 text-xs">
      <div className="font-semibold text-ink mb-1">{formatMonthLong(label ?? "")}</div>
      <div className="flex items-center justify-between gap-4">
        <span className="text-ink/55">{row.isForecast ? "Projected net cash flow" : "Net cash flow"}</span>
        <span className={`font-semibold tabular-nums ${row.value >= 0 ? "text-forest" : "text-status-red"}`}>
          {formatINR(row.value)}
        </span>
      </div>
    </div>
  );
}
