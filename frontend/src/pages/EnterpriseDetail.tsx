import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, Calendar, MapPin, Sparkles, Users } from "lucide-react";
import { api } from "../api/client";
import { useApi } from "../lib/useApi";
import type { SimulationResult } from "../api/types";
import FieldOfficerHeader from "../components/FieldOfficerHeader";
import RiskBadge from "../components/RiskBadge";
import VitalsGrid from "../components/VitalsGrid";
import ForecastChart from "../components/ForecastChart";
import NetCashFlowChart from "../components/NetCashFlowChart";
import RiskPanel from "../components/RiskPanel";
import CreditReadinessCard from "../components/CreditReadinessCard";
import WhatIfSimulator from "../components/WhatIfSimulator";
import SimulationDelta from "../components/SimulationDelta";

export default function EnterpriseDetail() {
  const { id } = useParams<{ id: string }>();
  const enterpriseId = Number(id);
  const [simulation, setSimulation] = useState<SimulationResult | null>(null);

  const { data, loading, error } = useApi(async () => {
    const [enterprise, forecast, risk, credit] = await Promise.all([
      api.getEnterprise(enterpriseId),
      api.getForecast(enterpriseId, 6),
      api.getRisk(enterpriseId),
      api.getCreditReadiness(enterpriseId),
    ]);
    return { enterprise, forecast, risk, credit };
  }, [enterpriseId]);

  if (loading) {
    return (
      <div className="min-h-screen bg-cream">
        <FieldOfficerHeader />
        <div className="text-center py-24 text-ink/40 text-sm">Loading enterprise profile…</div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="min-h-screen bg-cream">
        <FieldOfficerHeader />
        <div className="max-w-3xl mx-auto px-6 py-16 text-center">
          <p className="text-status-red font-medium">Couldn't load this enterprise.</p>
          <p className="text-ink/50 text-sm mt-1">{error}</p>
          <Link to="/dashboard" className="inline-block mt-4 text-forest font-semibold hover:underline">
            ← Back to Portfolio
          </Link>
        </div>
      </div>
    );
  }

  const { enterprise, forecast, risk, credit } = data;
  const activeForecast = simulation?.after.forecast ?? forecast;
  const activeRisk = simulation?.after.risk ?? risk;
  const activeCredit = simulation?.after.credit_readiness ?? credit;

  return (
    <div className="min-h-screen bg-cream">
      <FieldOfficerHeader />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6">
        <Link to="/dashboard" className="inline-flex items-center gap-1.5 text-sm text-ink/50 hover:text-forest mb-4">
          <ArrowLeft size={15} />
          Back to Portfolio
        </Link>

        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 mb-5">
          <div>
            <div className="flex items-center gap-3 flex-wrap">
              <h1 className="text-2xl font-bold text-ink">{enterprise.name}</h1>
              <RiskBadge level={activeRisk.level} score={activeRisk.score} />
            </div>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-2 text-sm text-ink/50">
              <span className="inline-flex items-center gap-1.5">
                <Sparkles size={13} />
                {enterprise.sector_label}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <MapPin size={13} />
                {enterprise.village}, {enterprise.region}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Calendar size={13} />
                Est. {enterprise.established_year}
              </span>
              {enterprise.owner_gender && (
                <span className="inline-flex items-center gap-1.5">
                  <Users size={13} />
                  {enterprise.owner_gender}
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="mb-6">
          <VitalsGrid vitals={enterprise.vitals} />
        </div>

        {simulation && (
          <div className="mb-6">
            <SimulationDelta result={simulation} />
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-[1fr_320px] gap-6 mb-6">
          <div className="bg-white border border-ink/8 rounded-2xl p-5 min-w-0">
            <div className="flex items-center justify-between mb-1">
              <h2 className="font-semibold text-ink">Cash Flow Forecast</h2>
              {activeForecast.cold_start && (
                <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-gold/15 text-gold border border-gold/30">
                  Cold-start: sector benchmark
                </span>
              )}
            </div>
            <p className="text-xs text-ink/40 mb-2">{activeForecast.model_note}</p>
            <ForecastChart
              history={activeForecast.history}
              forecast={activeForecast.forecast}
              compareForecast={simulation ? simulation.before.forecast.forecast : undefined}
            />
            <div className="mt-2 pt-3 border-t border-ink/8">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-ink/45 mb-1">
                Monthly Net Cash Flow
              </h3>
              <NetCashFlowChart history={activeForecast.history} forecast={activeForecast.forecast} />
            </div>
          </div>

          <WhatIfSimulator enterpriseId={enterpriseId} onResult={setSimulation} />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <RiskPanel risk={activeRisk} />
          <CreditReadinessCard credit={activeCredit} />
        </div>
      </main>
    </div>
  );
}
