import { Link } from "react-router-dom";
import type { EnterpriseListItem } from "../api/types";
import { RISK_STYLES } from "../lib/risk";

const RISK_TILE: Record<string, string> = {
  Green: "bg-status-green text-white",
  Amber: "bg-status-amber text-white",
  Red: "bg-status-red text-white",
};

export default function RiskHeatmap({ enterprises }: { enterprises: EnterpriseListItem[] }) {
  const bySector = new Map<string, EnterpriseListItem[]>();
  for (const e of enterprises) {
    const arr = bySector.get(e.sector_label) ?? [];
    arr.push(e);
    bySector.set(e.sector_label, arr);
  }

  return (
    <div className="bg-white border border-ink/8 rounded-2xl p-5">
      <div className="flex items-center justify-between mb-4">
        <h2 className="font-semibold text-ink">Portfolio Risk Heatmap</h2>
        <div className="flex items-center gap-3 text-xs text-ink/50">
          {(["Green", "Amber", "Red"] as const).map((lvl) => (
            <span key={lvl} className="inline-flex items-center gap-1.5">
              <span className={`w-2.5 h-2.5 rounded-sm ${RISK_STYLES[lvl].dot}`} />
              {RISK_STYLES[lvl].label}
            </span>
          ))}
        </div>
      </div>

      <div className="space-y-4">
        {[...bySector.entries()].map(([sector, list]) => (
          <div key={sector}>
            <div className="text-xs font-semibold uppercase tracking-wide text-ink/40 mb-1.5">
              {sector} <span className="font-normal normal-case text-ink/30">({list.length})</span>
            </div>
            <div className="grid grid-cols-4 sm:grid-cols-8 gap-1.5">
              {list
                .slice()
                .sort((a, b) => b.risk_score - a.risk_score)
                .map((e) => (
                  <Link
                    key={e.id}
                    to={`/dashboard/enterprise/${e.id}`}
                    title={`${e.name} — risk ${Math.round(e.risk_score)}`}
                    className={`group relative aspect-square rounded-lg flex flex-col items-center justify-center px-1 transition-transform hover:scale-[1.06] hover:z-10 hover:shadow-lg ${RISK_TILE[e.risk_level]}`}
                  >
                    <span className="text-[13px] font-bold leading-none">
                      {Math.round(e.risk_score)}
                    </span>
                    <span className="mt-1 text-[8px] font-medium leading-none text-center opacity-85 line-clamp-2 px-0.5">
                      {e.village}
                    </span>
                  </Link>
                ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
