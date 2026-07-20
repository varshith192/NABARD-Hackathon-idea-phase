import type { RiskLevel } from "../api/types";

export const RISK_STYLES: Record<
  RiskLevel,
  { text: string; bg: string; border: string; dot: string; label: string }
> = {
  Green: {
    text: "text-status-green",
    bg: "bg-status-green-bg",
    border: "border-status-green/30",
    dot: "bg-status-green",
    label: "Healthy",
  },
  Amber: {
    text: "text-status-amber",
    bg: "bg-status-amber-bg",
    border: "border-status-amber/30",
    dot: "bg-status-amber",
    label: "Watch",
  },
  Red: {
    text: "text-status-red",
    bg: "bg-status-red-bg",
    border: "border-status-red/30",
    dot: "bg-status-red",
    label: "At Risk",
  },
};

export function riskRank(level: RiskLevel): number {
  return level === "Red" ? 0 : level === "Amber" ? 1 : 2;
}
