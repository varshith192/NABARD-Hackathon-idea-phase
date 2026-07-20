import { ArrowRight } from "lucide-react";
import type { SimulationResult } from "../api/types";
import { formatINR } from "../lib/format";
import { RISK_STYLES } from "../lib/risk";

export default function SimulationDelta({ result }: { result: SimulationResult }) {
  const { before, after } = result;

  return (
    <div className="bg-gold/10 border border-gold/30 rounded-2xl p-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
      <DeltaCell
        label="Risk Score"
        before={`${Math.round(before.risk.score)} · ${before.risk.level}`}
        after={`${Math.round(after.risk.score)} · ${after.risk.level}`}
        afterClass={RISK_STYLES[after.risk.level].text}
      />
      <DeltaCell
        label="Credit Readiness"
        before={`${Math.round(before.credit_readiness.score)}`}
        after={`${Math.round(after.credit_readiness.score)}`}
        afterClass="text-forest"
      />
      <DeltaCell
        label="Eligible Loan"
        before={formatINR(before.credit_readiness.eligible_loan_amount, { compact: true })}
        after={formatINR(after.credit_readiness.eligible_loan_amount, { compact: true })}
        afterClass="text-forest"
      />
    </div>
  );
}

function DeltaCell({
  label,
  before,
  after,
  afterClass,
}: {
  label: string;
  before: string;
  after: string;
  afterClass: string;
}) {
  return (
    <div>
      <div className="text-[10px] font-semibold uppercase tracking-wide text-ink/45">{label}</div>
      <div className="mt-0.5 flex items-center gap-2 text-sm">
        <span className="text-ink/45 line-through decoration-ink/25">{before}</span>
        <ArrowRight size={13} className="text-ink/30" />
        <span className={`font-bold ${afterClass}`}>{after}</span>
      </div>
    </div>
  );
}
