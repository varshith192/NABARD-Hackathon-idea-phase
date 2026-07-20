import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowDown, ArrowUp, ArrowUpDown } from "lucide-react";
import type { EnterpriseListItem } from "../api/types";
import { formatINR } from "../lib/format";
import RiskBadge from "./RiskBadge";

type SortKey = "risk_score" | "name" | "avg_monthly_income_recent" | "latest_balance";

export default function PortfolioTable({ enterprises }: { enterprises: EnterpriseListItem[] }) {
  const [sortKey, setSortKey] = useState<SortKey>("risk_score");
  const [sortDir, setSortDir] = useState<1 | -1>(-1);

  function toggleSort(key: SortKey) {
    if (key === sortKey) {
      setSortDir((d) => (d === 1 ? -1 : 1));
    } else {
      setSortKey(key);
      setSortDir(-1);
    }
  }

  const sorted = enterprises.slice().sort((a, b) => {
    const av = a[sortKey];
    const bv = b[sortKey];
    const cmp = typeof av === "string" ? av.localeCompare(bv as string) : (av as number) - (bv as number);
    return cmp * sortDir;
  });

  const columns: { key: SortKey; label: string; align?: "right" }[] = [
    { key: "name", label: "Enterprise" },
    { key: "avg_monthly_income_recent", label: "Avg Monthly Income", align: "right" },
    { key: "latest_balance", label: "Cash Balance", align: "right" },
    { key: "risk_score", label: "Risk", align: "right" },
  ];

  return (
    <div className="bg-white border border-ink/8 rounded-2xl overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-ink/8 text-left">
              <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wide text-ink/45">
                Sector
              </th>
              {columns.map((col) => (
                <th
                  key={col.key}
                  className={`px-4 py-3 text-xs font-semibold uppercase tracking-wide text-ink/45 cursor-pointer select-none hover:text-ink/70 ${col.align === "right" ? "text-right" : "text-left"}`}
                  onClick={() => toggleSort(col.key)}
                >
                  <span className={`inline-flex items-center gap-1 ${col.align === "right" ? "flex-row-reverse" : ""}`}>
                    {col.label}
                    {sortKey === col.key ? (
                      sortDir === 1 ? (
                        <ArrowUp size={12} />
                      ) : (
                        <ArrowDown size={12} />
                      )
                    ) : (
                      <ArrowUpDown size={11} className="opacity-30" />
                    )}
                  </span>
                </th>
              ))}
              <th className="px-4 py-3" />
            </tr>
          </thead>
          <tbody>
            {sorted.map((e) => (
              <tr key={e.id} className="border-b border-ink/5 last:border-0 hover:bg-cream/60 transition-colors">
                <td className="px-4 py-3 text-ink/55 text-xs font-medium whitespace-nowrap">
                  {e.sector_label}
                </td>
                <td className="px-4 py-3">
                  <Link to={`/dashboard/enterprise/${e.id}`} className="font-medium text-ink hover:text-forest">
                    {e.name}
                  </Link>
                  <div className="text-xs text-ink/40">
                    {e.village} · {e.region}
                  </div>
                </td>
                <td className="px-4 py-3 text-right tabular-nums text-ink/80">
                  {formatINR(e.avg_monthly_income_recent, { compact: true })}
                </td>
                <td className="px-4 py-3 text-right tabular-nums text-ink/80">
                  {formatINR(e.latest_balance, { compact: true })}
                </td>
                <td className="px-4 py-3 text-right">
                  <RiskBadge level={e.risk_level} score={e.risk_score} size="sm" />
                </td>
                <td className="px-4 py-3 text-right">
                  <Link
                    to={`/dashboard/enterprise/${e.id}`}
                    className="text-xs font-semibold text-forest hover:underline whitespace-nowrap"
                  >
                    View →
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
