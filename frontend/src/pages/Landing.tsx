import { Link } from "react-router-dom";
import { ArrowRight, BarChart3, ShieldCheck, Smartphone, TrendingUp } from "lucide-react";
import Logo from "../components/Logo";

export default function Landing() {
  return (
    <div className="min-h-screen bg-cream relative overflow-hidden">
      <div
        className="absolute inset-0 opacity-[0.06] pointer-events-none"
        style={{
          backgroundImage:
            "radial-gradient(circle at 1px 1px, var(--color-ink) 1px, transparent 0)",
          backgroundSize: "28px 28px",
        }}
      />
      <div
        className="absolute -top-40 -right-40 w-[520px] h-[520px] rounded-full bg-moss/20 blur-3xl pointer-events-none"
      />
      <div
        className="absolute -bottom-40 -left-40 w-[480px] h-[480px] rounded-full bg-forest/10 blur-3xl pointer-events-none"
      />

      <div className="relative max-w-5xl mx-auto px-6 pt-10 pb-24 flex flex-col min-h-screen">
        <Logo size="lg" />

        <div className="flex-1 flex flex-col items-center justify-center text-center py-16">
          <span className="inline-flex items-center gap-2 text-xs font-semibold tracking-wide uppercase text-forest bg-moss/15 border border-moss/30 rounded-full px-3.5 py-1.5 mb-8">
            NABARD Hackathon Prototype
          </span>

          <h1 className="text-4xl sm:text-6xl font-bold text-ink tracking-tight leading-[1.08] max-w-3xl">
            AI-Driven Cash Flow Prediction &amp; Risk Flagging
            <span className="text-forest"> for Rural Micro-Enterprises</span>
          </h1>

          <p className="mt-7 text-lg sm:text-xl font-medium text-ink/70 max-w-xl">
            "Predict Early. Prevent Risk. Enable Credit."
          </p>

          <p className="mt-4 text-sm sm:text-base text-ink/55 max-w-2xl leading-relaxed">
            GramSetu AI forecasts seasonal cash flow, flags liquidity stress 30–60 days
            ahead, and turns alternative data — digital transactions, market prices,
            climate signals — into an explainable credit-readiness score for dairy,
            poultry, food-processing, handicrafts and rural-retail enterprises.
          </p>

          <div className="mt-10 flex flex-col sm:flex-row items-center gap-4">
            <Link
              to="/dashboard"
              className="group inline-flex items-center gap-2 bg-forest text-cream font-semibold px-6 py-3.5 rounded-xl shadow-lg shadow-forest/20 hover:bg-forest-dark transition-colors"
            >
              <BarChart3 size={19} />
              Open Field-Officer Dashboard
              <ArrowRight size={17} className="group-hover:translate-x-0.5 transition-transform" />
            </Link>
            <Link
              to="/app"
              className="inline-flex items-center gap-2 bg-white text-forest font-semibold px-6 py-3.5 rounded-xl border border-forest/25 hover:border-forest/50 transition-colors"
            >
              <Smartphone size={18} />
              Try Enterprise App View
            </Link>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
          <FeatureCard
            icon={TrendingUp}
            title="Cash Flow Forecasting"
            description="6-month forecasts with confidence bands, cold-started from sector patterns for new enterprises."
          />
          <FeatureCard
            icon={ShieldCheck}
            title="Early Warning Engine"
            description="A 0–100 composite risk score with the top 3 plain-language drivers behind every flag."
          />
          <FeatureCard
            icon={Smartphone}
            title="Credit Readiness"
            description="An explainable score, indicative loan amount and a live what-if simulator for field officers."
          />
        </div>
      </div>
    </div>
  );
}

function FeatureCard({
  icon: Icon,
  title,
  description,
}: {
  icon: typeof TrendingUp;
  title: string;
  description: string;
}) {
  return (
    <div className="bg-white/70 border border-ink/8 rounded-2xl p-5 backdrop-blur-sm">
      <div className="w-10 h-10 rounded-lg bg-forest/10 flex items-center justify-center mb-3">
        <Icon size={19} className="text-forest" strokeWidth={2.2} />
      </div>
      <h3 className="font-semibold text-ink mb-1.5">{title}</h3>
      <p className="text-sm text-ink/60 leading-relaxed">{description}</p>
    </div>
  );
}
