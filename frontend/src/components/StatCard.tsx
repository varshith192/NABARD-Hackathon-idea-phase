export default function StatCard({
  label,
  value,
  sub,
  accent = "text-ink",
}: {
  label: string;
  value: string;
  sub?: string;
  accent?: string;
}) {
  return (
    <div className="bg-white border border-ink/8 rounded-2xl px-5 py-4">
      <div className="text-xs font-semibold uppercase tracking-wide text-ink/45">{label}</div>
      <div className={`mt-1.5 text-2xl font-bold ${accent}`}>{value}</div>
      {sub && <div className="mt-0.5 text-xs text-ink/45">{sub}</div>}
    </div>
  );
}
