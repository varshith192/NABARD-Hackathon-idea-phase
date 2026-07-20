import { Clock, Sparkles } from "lucide-react";
import type { RiskResult } from "../api/types";
import { RISK_STYLES } from "../lib/risk";
import ScoreGauge from "./ScoreGauge";

const GAUGE_COLOR: Record<string, string> = {
  Green: "#2E7D32",
  Amber: "#F59E0B",
  Red: "#DC2626",
};

export default function RiskPanel({ risk }: { risk: RiskResult }) {
  const style = RISK_STYLES[risk.level];

  return (
    <div className="bg-white border border-ink/8 rounded-2xl p-5">
      <div className="flex items-center justify-between mb-1">
        <h2 className="font-semibold text-ink">Early Warning — Risk Score</h2>
        <span className={`text-xs font-semibold px-2.5 py-1 rounded-full ${style.bg} ${style.text}`}>
          {style.label}
        </span>
      </div>

      <div className="flex items-center gap-5 py-2">
        <ScoreGauge value={risk.score} color={GAUGE_COLOR[risk.level]} label="/ 100" />
        <div className="flex-1 min-w-0">
          {risk.earliest_shortfall_days !== null ? (
            <div className="flex items-start gap-2 text-sm">
              <Clock size={16} className="text-status-red mt-0.5 shrink-0" />
              <span className="text-ink/75">
                Cash shortfall projected in{" "}
                <strong className="text-status-red">~{risk.earliest_shortfall_days} days</strong>
              </span>
            </div>
          ) : (
            <p className="text-sm text-ink/60">No liquidity shortfall projected within the forecast window.</p>
          )}
          <p className="text-xs text-ink/40 mt-2">
            Composite of liquidity, volatility, repayment, market &amp; climate signals.
          </p>
        </div>
      </div>

      <div className="mt-3 pt-4 border-t border-ink/8">
        <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-ink/45 mb-2.5">
          <Sparkles size={13} />
          Top 3 Drivers
          <span className="font-normal normal-case text-ink/30">
            ({risk.explainability_method === "shap" ? "SHAP explainability" : "feature contribution"})
          </span>
        </div>
        <ol className="space-y-2">
          {risk.top_drivers.map((d, i) => (
            <li key={i} className="flex gap-2.5 text-sm">
              <span className="shrink-0 w-5 h-5 rounded-full bg-ink/5 text-ink/50 text-[11px] font-bold flex items-center justify-center mt-0.5">
                {i + 1}
              </span>
              <div>
                <span className="font-medium text-ink">{d.driver}</span>
                <p className="text-ink/60 text-[13px] leading-snug">{d.message}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}
