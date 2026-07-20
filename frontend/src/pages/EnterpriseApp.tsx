import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  IndianRupee,
  Landmark,
  Lightbulb,
  Loader2,
  PiggyBank,
  Receipt,
  ShieldAlert,
  Wallet,
} from "lucide-react";
import { api } from "../api/client";
import { useApi } from "../lib/useApi";
import type { FullProfile } from "../api/types";
import { SECTOR_ICONS } from "../lib/sectorIcons";
import { formatINR } from "../lib/format";
import { generateSuggestions, riskAlertMessage } from "../lib/suggestions";
import { RISK_STYLES } from "../lib/risk";
import ScoreGauge from "../components/ScoreGauge";

const ALERT_ICON = { Green: CheckCircle2, Amber: AlertTriangle, Red: ShieldAlert };
const GAUGE_COLOR: Record<string, string> = { Green: "#2E7D32", Amber: "#F59E0B", Red: "#DC2626" };

export default function EnterpriseApp() {
  const { id } = useParams<{ id: string }>();
  const enterpriseId = Number(id);

  const { data, loading, error } = useApi(async () => {
    const [enterprise, risk, credit] = await Promise.all([
      api.getEnterprise(enterpriseId),
      api.getRisk(enterpriseId),
      api.getCreditReadiness(enterpriseId),
    ]);
    return { enterprise, risk, credit };
  }, [enterpriseId]);

  const [form, setForm] = useState({ savings: "", loan_outstanding: "", income: "", expenses: "" });
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState<FullProfile | null>(null);

  useEffect(() => {
    if (data) {
      setForm({
        savings: String(Math.round(data.enterprise.vitals.latest_savings)),
        loan_outstanding: String(Math.round(data.enterprise.vitals.latest_loan_outstanding)),
        income: "",
        expenses: "",
      });
    }
  }, [data]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      const result = await api.addRecord(enterpriseId, {
        savings: Number(form.savings) || 0,
        loan_outstanding: Number(form.loan_outstanding) || 0,
        income: Number(form.income) || 0,
        expenses: Number(form.expenses) || 0,
      });
      setSubmitted(result);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return <CenteredNote text="Loading your business…" />;
  }
  if (error || !data) {
    return <CenteredNote text={`Couldn't load this business. ${error ?? ""}`} isError />;
  }

  const sector = data.enterprise.sector;
  const SectorIcon = SECTOR_ICONS[sector];
  const activeVitals = submitted?.vitals ?? data.enterprise.vitals;
  const activeRisk = submitted?.risk ?? data.risk;
  const activeCredit = submitted?.credit_readiness ?? data.credit;
  const AlertIcon = ALERT_ICON[activeRisk.level];
  const style = RISK_STYLES[activeRisk.level];
  const suggestions = generateSuggestions(sector, activeVitals, activeRisk);

  return (
    <div className="min-h-screen bg-cream flex flex-col items-center">
      <div className="w-full max-w-md flex-1 px-5 py-6 pb-16">
        <div className="flex items-center justify-between mb-5">
          <Link to="/app" className="inline-flex items-center gap-1.5 text-sm text-ink/45 hover:text-forest">
            <ArrowLeft size={15} />
            Switch business
          </Link>
          <SectorIcon size={20} className="text-forest" />
        </div>

        <h1 className="text-xl font-bold text-ink leading-snug">{data.enterprise.name}</h1>
        <p className="text-sm text-ink/45 mb-5">
          {data.enterprise.village} · {data.enterprise.sector_label}
        </p>

        {submitted && (
          <div className="mb-4 flex items-center gap-2 text-xs font-medium text-forest bg-moss/15 border border-moss/30 rounded-xl px-3 py-2">
            <CheckCircle2 size={14} />
            This month's numbers were saved — your outlook below is up to date.
          </div>
        )}

        {/* Risk alert */}
        <div className={`rounded-2xl border p-5 mb-5 ${style.bg} ${style.border}`}>
          <div className="flex items-center gap-3">
            <div className={`w-12 h-12 rounded-full flex items-center justify-center shrink-0 ${style.dot}`}>
              <AlertIcon size={24} className="text-white" strokeWidth={2.2} />
            </div>
            <div>
              <div className={`text-lg font-bold ${style.text}`}>{style.label}</div>
              <div className="text-xs text-ink/40">Risk score {Math.round(activeRisk.score)}/100</div>
            </div>
          </div>
          <p className="mt-3 text-sm text-ink/75 leading-relaxed">{riskAlertMessage(activeRisk)}</p>
        </div>

        {/* Credit readiness */}
        <div className="bg-white border border-ink/8 rounded-2xl p-5 mb-5">
          <h2 className="font-semibold text-ink mb-2 text-sm">Your Credit Readiness Score</h2>
          <div className="flex items-center gap-4">
            <ScoreGauge value={activeCredit.score} color={GAUGE_COLOR[activeRisk.level]} label="/ 100" />
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-wide text-ink/40 flex items-center gap-1">
                <IndianRupee size={11} />
                Eligible loan
              </div>
              <div className="text-xl font-bold text-forest">
                {formatINR(activeCredit.eligible_loan_amount)}
              </div>
              <div className="text-[11px] text-ink/40 mt-0.5">{activeCredit.confidence} confidence</div>
            </div>
          </div>
        </div>

        {/* Suggestions */}
        <div className="mb-5">
          <h2 className="font-semibold text-ink mb-2.5 text-sm flex items-center gap-1.5">
            <Lightbulb size={15} className="text-gold" />
            What you can do
          </h2>
          <div className="space-y-2.5">
            {suggestions.map((s, i) => (
              <div key={i} className="flex gap-3 bg-white border border-ink/8 rounded-xl px-4 py-3">
                <span className="shrink-0 w-6 h-6 rounded-full bg-forest/10 text-forest text-xs font-bold flex items-center justify-center mt-0.5">
                  {i + 1}
                </span>
                <p className="text-sm text-ink/75 leading-snug">{s}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Data entry form */}
        <div className="bg-white border border-ink/8 rounded-2xl p-5">
          <h2 className="font-semibold text-ink mb-1 text-sm">Update this month's numbers</h2>
          <p className="text-xs text-ink/40 mb-4">
            Enter what you have — this updates your alert and credit score right away.
          </p>
          <form onSubmit={handleSubmit} className="space-y-4">
            <FormField
              icon={PiggyBank}
              label="Savings"
              value={form.savings}
              onChange={(v) => setForm((f) => ({ ...f, savings: v }))}
            />
            <FormField
              icon={Landmark}
              label="Loan Outstanding"
              value={form.loan_outstanding}
              onChange={(v) => setForm((f) => ({ ...f, loan_outstanding: v }))}
            />
            <FormField
              icon={Wallet}
              label="Income this month"
              value={form.income}
              onChange={(v) => setForm((f) => ({ ...f, income: v }))}
              placeholder="0"
            />
            <FormField
              icon={Receipt}
              label="Expenses this month"
              value={form.expenses}
              onChange={(v) => setForm((f) => ({ ...f, expenses: v }))}
              placeholder="0"
            />
            <button
              type="submit"
              disabled={submitting}
              className="w-full flex items-center justify-center gap-2 bg-forest text-cream font-semibold py-3.5 rounded-xl active:scale-[0.99] transition-transform disabled:opacity-60"
            >
              {submitting && <Loader2 size={16} className="animate-spin" />}
              {submitting ? "Saving…" : "Save & Update My Score"}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}

function FormField({
  icon: Icon,
  label,
  value,
  onChange,
  placeholder,
}: {
  icon: typeof Wallet;
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
}) {
  return (
    <label className="block">
      <span className="flex items-center gap-1.5 text-xs font-semibold text-ink/55 mb-1.5">
        <Icon size={13} />
        {label} (₹)
      </span>
      <input
        type="number"
        inputMode="numeric"
        min={0}
        value={value}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        className="w-full text-lg font-medium px-4 py-3 rounded-xl border border-ink/12 bg-cream/40 focus:outline-none focus:ring-2 focus:ring-forest/30"
      />
    </label>
  );
}

function CenteredNote({ text, isError }: { text: string; isError?: boolean }) {
  return (
    <div className="min-h-screen bg-cream flex items-center justify-center px-6">
      <p className={`text-sm text-center ${isError ? "text-status-red" : "text-ink/40"}`}>{text}</p>
    </div>
  );
}
