import { AlertTriangle, CheckCircle2, ShieldAlert } from "lucide-react";
import type { RiskLevel } from "../api/types";
import { RISK_STYLES } from "../lib/risk";

const ICONS: Record<RiskLevel, typeof CheckCircle2> = {
  Green: CheckCircle2,
  Amber: AlertTriangle,
  Red: ShieldAlert,
};

export default function RiskBadge({
  level,
  score,
  size = "md",
}: {
  level: RiskLevel;
  score?: number;
  size?: "sm" | "md" | "lg";
}) {
  const style = RISK_STYLES[level];
  const Icon = ICONS[level];
  const sizing =
    size === "sm"
      ? "text-xs px-2 py-0.5 gap-1"
      : size === "lg"
        ? "text-base px-4 py-1.5 gap-2"
        : "text-sm px-3 py-1 gap-1.5";
  const iconSize = size === "lg" ? 18 : size === "sm" ? 12 : 14;

  return (
    <span
      className={`inline-flex items-center rounded-full border font-semibold ${style.bg} ${style.text} ${style.border} ${sizing}`}
    >
      <Icon size={iconSize} strokeWidth={2.5} />
      {level}
      {score !== undefined && <span className="opacity-70 font-normal">· {Math.round(score)}</span>}
    </span>
  );
}
