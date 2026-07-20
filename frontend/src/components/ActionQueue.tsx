import { Link } from "react-router-dom";
import { Clock, MapPin } from "lucide-react";
import type { EnterpriseListItem } from "../api/types";
import { RISK_STYLES } from "../lib/risk";

export default function ActionQueue({ enterprises }: { enterprises: EnterpriseListItem[] }) {
  const queue = enterprises
    .filter((e) => e.risk_level !== "Green")
    .slice()
    .sort((a, b) => b.risk_score - a.risk_score);

  return (
    <div className="bg-white border border-ink/8 rounded-2xl p-5 h-fit sticky top-20">
      <h2 className="font-semibold text-ink mb-1">Action Queue</h2>
      <p className="text-xs text-ink/45 mb-4">
        Prioritized by risk score — who to visit first, and why.
      </p>

      {queue.length === 0 ? (
        <p className="text-sm text-ink/50 py-6 text-center">
          No enterprises currently flagged. Portfolio is healthy.
        </p>
      ) : (
        <ol className="space-y-2.5 max-h-[600px] overflow-y-auto pr-1">
          {queue.map((e, i) => {
            const style = RISK_STYLES[e.risk_level];
            return (
              <li key={e.id}>
                <Link
                  to={`/dashboard/enterprise/${e.id}`}
                  className={`block rounded-xl border p-3 hover:shadow-sm transition-shadow ${style.bg} ${style.border}`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className={`shrink-0 w-5 h-5 rounded-full ${style.dot} text-white text-[10px] font-bold flex items-center justify-center`}>
                        {i + 1}
                      </span>
                      <span className="font-semibold text-ink text-sm truncate">{e.name}</span>
                    </div>
                    <span className={`shrink-0 text-xs font-bold ${style.text}`}>
                      {Math.round(e.risk_score)}
                    </span>
                  </div>
                  <div className="mt-1.5 flex items-center gap-1 text-[11px] text-ink/50">
                    <MapPin size={11} />
                    {e.village} · {e.sector_label}
                  </div>
                  {e.top_driver_message && (
                    <p className="mt-1.5 text-xs text-ink/70 leading-snug">{e.top_driver_message}</p>
                  )}
                  {e.earliest_shortfall_days !== null && (
                    <div className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-medium text-ink/60">
                      <Clock size={11} />
                      Shortfall risk in ~{e.earliest_shortfall_days} days
                    </div>
                  )}
                </Link>
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}
