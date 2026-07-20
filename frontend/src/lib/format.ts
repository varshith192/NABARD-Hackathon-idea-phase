export function formatINR(value: number, opts?: { compact?: boolean }): string {
  if (opts?.compact) {
    const abs = Math.abs(value);
    if (abs >= 1_00_00_000) return `₹${(value / 1_00_00_000).toFixed(2)}Cr`;
    if (abs >= 1_00_000) return `₹${(value / 1_00_000).toFixed(2)}L`;
    if (abs >= 1_000) return `₹${(value / 1_000).toFixed(1)}K`;
    return `₹${Math.round(value)}`;
  }
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(value);
}

export function formatMonth(iso: string): string {
  const d = new Date(iso + (iso.length === 7 ? "-01" : ""));
  return d.toLocaleDateString("en-IN", { month: "short", year: "2-digit" });
}

export function formatMonthLong(iso: string): string {
  const d = new Date(iso + (iso.length === 7 ? "-01" : ""));
  return d.toLocaleDateString("en-IN", { month: "long", year: "numeric" });
}

export function formatPercent(value: number, digits = 0): string {
  return `${value.toFixed(digits)}%`;
}
