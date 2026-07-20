import type { Vitals } from "../api/types";

function scoreColor(value: number, invert = false) {
  const v = invert ? 100 - value : value;
  if (v >= 65) return "text-status-green";
  if (v >= 40) return "text-status-amber";
  return "text-status-red";
}

export default function VitalsGrid({ vitals }: { vitals: Vitals }) {
  const items: { label: string; value: string; color: string }[] = [
    {
      label: "Cash Flow Regularity",
      value: `${Math.round(vitals.cash_flow_regularity)}/100`,
      color: scoreColor(vitals.cash_flow_regularity),
    },
    {
      label: "Income Volatility",
      value: `${Math.round(vitals.income_volatility)}%`,
      color: scoreColor(vitals.income_volatility, true),
    },
    {
      label: "Seasonal Alignment",
      value: `${Math.round(vitals.seasonal_alignment)}/100`,
      color: scoreColor(vitals.seasonal_alignment),
    },
    {
      label: "Repayment Consistency",
      value: `${Math.round(vitals.repayment_consistency)}%`,
      color: scoreColor(vitals.repayment_consistency),
    },
    {
      label: "Working-Capital Runway",
      value: `${Math.round(vitals.working_capital_runway_days)}d`,
      color: scoreColor((vitals.working_capital_runway_days / 365) * 100),
    },
    {
      label: "Market Exposure",
      value: `${Math.round(vitals.market_exposure)}/100`,
      color: scoreColor(vitals.market_exposure, true),
    },
    {
      label: "Climate Exposure",
      value: `${Math.round(vitals.climate_exposure)}/100`,
      color: scoreColor(vitals.climate_exposure, true),
    },
  ];

  return (
    <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5">
      {items.map((it) => (
        <div key={it.label} className="bg-white border border-ink/8 rounded-xl px-3 py-2.5">
          <div className={`text-lg font-bold tabular-nums ${it.color}`}>{it.value}</div>
          <div className="text-[10px] font-medium text-ink/45 leading-tight mt-0.5">{it.label}</div>
        </div>
      ))}
    </div>
  );
}
