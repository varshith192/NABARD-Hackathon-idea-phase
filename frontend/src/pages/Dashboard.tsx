import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import { api } from "../api/client";
import { useApi } from "../lib/useApi";
import FieldOfficerHeader from "../components/FieldOfficerHeader";
import StatCard from "../components/StatCard";
import RiskHeatmap from "../components/RiskHeatmap";
import PortfolioTable from "../components/PortfolioTable";
import ActionQueue from "../components/ActionQueue";
import { formatINR } from "../lib/format";

const SECTORS = [
  { key: "all", label: "All Sectors" },
  { key: "dairy", label: "Dairy" },
  { key: "poultry", label: "Poultry" },
  { key: "food_processing", label: "Food Processing" },
  { key: "handicrafts", label: "Handicrafts" },
  { key: "retail", label: "Rural Retail" },
];

export default function Dashboard() {
  const { data: enterprises, loading, error } = useApi(() => api.listEnterprises(), []);
  const [sector, setSector] = useState("all");
  const [query, setQuery] = useState("");

  const filtered = useMemo(() => {
    if (!enterprises) return [];
    return enterprises.filter((e) => {
      if (sector !== "all" && e.sector !== sector) return false;
      if (query && !`${e.name} ${e.village} ${e.region}`.toLowerCase().includes(query.toLowerCase()))
        return false;
      return true;
    });
  }, [enterprises, sector, query]);

  const counts = useMemo(() => {
    const base = { Green: 0, Amber: 0, Red: 0 };
    for (const e of filtered) base[e.risk_level]++;
    return base;
  }, [filtered]);

  const totalIncome = useMemo(
    () => filtered.reduce((sum, e) => sum + e.avg_monthly_income_recent, 0),
    [filtered],
  );

  return (
    <div className="min-h-screen bg-cream">
      <FieldOfficerHeader />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-6">
          <div>
            <h1 className="text-2xl font-bold text-ink">Portfolio Overview</h1>
            <p className="text-sm text-ink/50 mt-0.5">
              {filtered.length} rural micro-enterprises across 5 sectors
            </p>
          </div>
          <div className="relative w-full sm:w-72">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink/35" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search by name or village…"
              className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-ink/12 bg-white focus:outline-none focus:ring-2 focus:ring-forest/30"
            />
          </div>
        </div>

        {error && (
          <div className="mb-6 rounded-xl border border-status-red/30 bg-status-red-bg text-status-red text-sm px-4 py-3">
            Couldn't reach the GramSetu API at the configured backend URL. Is <code>uvicorn</code> running?
            <br />
            <span className="opacity-70">{error}</span>
          </div>
        )}

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
          <StatCard label="Portfolio" value={String(filtered.length)} sub="enterprises tracked" />
          <StatCard label="Healthy" value={String(counts.Green)} accent="text-status-green" sub="Green flag" />
          <StatCard label="Watch" value={String(counts.Amber)} accent="text-status-amber" sub="Amber flag" />
          <StatCard label="At Risk" value={String(counts.Red)} accent="text-status-red" sub="Red flag" />
        </div>

        <div className="flex flex-wrap items-center gap-2 mb-6">
          {SECTORS.map((s) => (
            <button
              key={s.key}
              onClick={() => setSector(s.key)}
              className={`text-sm font-medium px-3.5 py-1.5 rounded-full border transition-colors ${
                sector === s.key
                  ? "bg-forest text-cream border-forest"
                  : "bg-white text-ink/60 border-ink/10 hover:border-forest/40 hover:text-forest"
              }`}
            >
              {s.label}
            </button>
          ))}
          <span className="ml-auto text-xs text-ink/40 hidden sm:inline">
            Avg. monthly portfolio income: <strong className="text-ink/60">{formatINR(totalIncome, { compact: true })}</strong>
          </span>
        </div>

        {loading ? (
          <div className="text-center py-24 text-ink/40 text-sm">Loading portfolio…</div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-[1fr_340px] gap-6">
            <div className="space-y-6 min-w-0">
              <RiskHeatmap enterprises={filtered} />
              <PortfolioTable enterprises={filtered} />
            </div>
            <ActionQueue enterprises={filtered} />
          </div>
        )}
      </main>
    </div>
  );
}
