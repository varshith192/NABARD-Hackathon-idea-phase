import { BadgeCheck, IndianRupee } from "lucide-react";
import type { CreditReadiness } from "../api/types";
import { formatINR } from "../lib/format";
import ScoreGauge from "./ScoreGauge";

const CONFIDENCE_STYLE: Record<string, string> = {
  Low: "bg-status-amber-bg text-status-amber",
  Medium: "bg-forest/10 text-forest",
  High: "bg-status-green-bg text-status-green",
};

export default function CreditReadinessCard({ credit }: { credit: CreditReadiness }) {
  return (
    <div className="bg-white border border-ink/8 rounded-2xl p-5">
      <div className="flex items-center justify-between mb-1">
        <h2 className="font-semibold text-ink">Credit Readiness</h2>
        <span className={`text-xs font-semibold px-2.5 py-1 rounded-full ${CONFIDENCE_STYLE[credit.confidence]}`}>
          {credit.confidence} confidence
        </span>
      </div>

      <div className="flex items-center gap-5 py-2">
        <ScoreGauge value={credit.score} color="#1E5631" label="/ 100" />
        <div className="flex-1">
          <div className="text-xs font-semibold uppercase tracking-wide text-ink/40 flex items-center gap-1">
            <IndianRupee size={12} />
            Indicative Eligible Loan
          </div>
          <div className="text-2xl font-bold text-forest mt-0.5">
            {formatINR(credit.eligible_loan_amount)}
          </div>
        </div>
      </div>

      <div className="mt-3 pt-4 border-t border-ink/8">
        <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-ink/45 mb-2.5">
          <BadgeCheck size={13} />
          Supporting Reasons
        </div>
        <ul className="space-y-1.5">
          {credit.reasons.map((r, i) => (
            <li key={i} className="text-[13px] text-ink/65 leading-snug flex gap-2">
              <span className="text-moss mt-1">●</span>
              <span>{r}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
