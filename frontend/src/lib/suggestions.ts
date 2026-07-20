import type { RiskResult, Sector, Vitals } from "../api/types";
import { formatINR } from "./format";

const SEASONAL_TIPS: Record<Sector, string> = {
  dairy: "Milk output typically dips in the summer lean season (Apr–Jun). Build a small buffer before then.",
  poultry: "Demand usually softens during the monsoon (Jul–Aug) and peaks around weddings and Oct–Dec festivals.",
  food_processing: "Income is harvest-linked — plan working capital around the post-harvest peaks (Apr and Oct–Nov).",
  handicrafts: "Demand peaks near Diwali (Oct–Nov) — stock up on raw materials early to catch the festival season.",
  retail: "Sales typically peak around Diwali, Holi and local harvest paydays — stock inventory ahead of these.",
};

export function generateSuggestions(sector: Sector, vitals: Vitals, risk: RiskResult): string[] {
  const tips: string[] = [];

  if (risk.level !== "Green") {
    const setAside = Math.max(500, Math.round((vitals.avg_monthly_income_recent * 0.12) / 100) * 100);
    tips.push(
      `Set aside ${formatINR(setAside, { compact: true })} this month to build a buffer against the projected shortfall.`,
    );
  } else {
    tips.push(
      "Your cash flow is healthy and regular — this is a good time to build savings or explore a growth loan.",
    );
  }

  tips.push(SEASONAL_TIPS[sector]);

  if (vitals.repayment_consistency < 70) {
    tips.push(
      "Repayments have been irregular recently — talk to your lender about a revised schedule before it affects your score.",
    );
  } else {
    tips.push("Keep repayments on schedule — consistent repayment is the biggest lever on your credit score.");
  }

  return tips.slice(0, 3);
}

export function riskAlertMessage(risk: RiskResult): string {
  if (risk.level === "Red") {
    return risk.earliest_shortfall_days !== null
      ? `Your business may run short on cash in about ${risk.earliest_shortfall_days} days. Please review the suggestions below.`
      : "Your business is showing signs of financial stress. Please review the suggestions below.";
  }
  if (risk.level === "Amber") {
    return "Your business needs some attention — a few warning signs are building up. Here's what to watch.";
  }
  return "Your business finances look healthy and stable right now. Keep it up!";
}
