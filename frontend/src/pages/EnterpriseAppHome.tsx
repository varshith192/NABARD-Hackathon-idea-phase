import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, Search } from "lucide-react";
import { api } from "../api/client";
import { useApi } from "../lib/useApi";
import { SECTOR_ICONS } from "../lib/sectorIcons";
import Logo from "../components/Logo";

export default function EnterpriseAppHome() {
  const { data: enterprises, loading } = useApi(() => api.listEnterprises(), []);
  const [query, setQuery] = useState("");

  const filtered = (enterprises ?? []).filter((e) =>
    `${e.name} ${e.village}`.toLowerCase().includes(query.toLowerCase()),
  );

  return (
    <div className="min-h-screen bg-cream flex flex-col items-center">
      <div className="w-full max-w-md flex-1 flex flex-col px-5 py-6">
        <Link to="/" className="inline-flex items-center gap-1.5 text-sm text-ink/45 hover:text-forest mb-5">
          <ArrowLeft size={15} />
          Back
        </Link>

        <Logo size="lg" />

        <h1 className="text-xl font-bold text-ink mt-6">Which business is yours?</h1>
        <p className="text-sm text-ink/50 mt-1 mb-4">
          Prototype picker — a real deployment would sign you in automatically.
        </p>

        <div className="relative mb-4">
          <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-ink/35" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search your business or village…"
            className="w-full pl-10 pr-4 py-3 text-base rounded-xl border border-ink/12 bg-white focus:outline-none focus:ring-2 focus:ring-forest/30"
          />
        </div>

        {loading ? (
          <div className="text-center py-16 text-ink/40 text-sm">Loading…</div>
        ) : (
          <div className="space-y-2.5 pb-6">
            {filtered.map((e) => {
              const Icon = SECTOR_ICONS[e.sector];
              return (
                <Link
                  key={e.id}
                  to={`/app/${e.id}`}
                  className="flex items-center gap-3.5 bg-white border border-ink/8 rounded-2xl px-4 py-3.5 hover:border-forest/40 hover:shadow-sm transition-all active:scale-[0.99]"
                >
                  <div className="w-11 h-11 rounded-xl bg-forest/10 flex items-center justify-center shrink-0">
                    <Icon size={22} className="text-forest" />
                  </div>
                  <div className="min-w-0">
                    <div className="font-semibold text-ink truncate">{e.name}</div>
                    <div className="text-xs text-ink/45">
                      {e.village} · {e.sector_label}
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
