"""
Credit Readiness Score: blends repayment behaviour, cash-flow stability,
income stability, business vintage, digital-transaction footprint and the
inverse of the current risk score into a single 0-100 score, an indicative
eligible loan amount, a confidence label, and plain-language reasons.
"""
from datetime import date

import numpy as np

from app.models import Enterprise
from app.seed_data import SECTORS

WEIGHTS = {
    "repayment_consistency": 0.25,
    "cash_flow_regularity": 0.15,
    "income_stability": 0.15,
    "business_vintage": 0.10,
    "digital_engagement": 0.10,
    "inverse_risk": 0.25,
}


def _confidence_level(months_of_history: int, cold_start: bool) -> str:
    if cold_start or months_of_history < 3:
        return "Low"
    if months_of_history < 12:
        return "Medium"
    return "High"


def compute_credit_readiness(enterprise: Enterprise, vitals: dict, risk_result: dict,
                              forecast_result: dict) -> dict:
    years_in_business = date.today().year - (enterprise.established_year or date.today().year)
    business_vintage_score = float(np.clip(years_in_business / 10.0, 0, 1) * 100)
    income_stability = float(np.clip(100 - vitals["income_volatility"], 0, 100))
    # UPI regularity is already folded into cash_flow_regularity in vitals.py;
    # reuse it directly as the digital-engagement proxy.
    digital_engagement = float(np.clip(vitals["cash_flow_regularity"], 0, 100))
    inverse_risk = float(np.clip(100 - risk_result["score"], 0, 100))

    components = {
        "repayment_consistency": vitals["repayment_consistency"],
        "cash_flow_regularity": vitals["cash_flow_regularity"],
        "income_stability": income_stability,
        "business_vintage": business_vintage_score,
        "digital_engagement": digital_engagement,
        "inverse_risk": inverse_risk,
    }
    score = float(np.clip(sum(WEIGHTS[k] * v for k, v in components.items()), 0, 100))

    cold_start = forecast_result.get("cold_start", False)
    confidence = _confidence_level(vitals["months_of_history"], cold_start)

    multiplier = 1.0 + (score / 100.0) * 5.0
    avg_income = max(1000.0, vitals["avg_monthly_income_recent"])
    eligible = avg_income * multiplier
    if cold_start:
        eligible *= 0.5  # limited history -> conservative offer
    eligible = float(np.clip(eligible, 5000, avg_income * 10))
    eligible = round(eligible / 1000.0) * 1000.0

    sector_label = SECTORS.get(enterprise.sector, {}).get("label", enterprise.sector.title())
    reasons = []
    reasons.append(
        f"Repayment consistency at {vitals['repayment_consistency']:.0f}% over the recent window"
        if vitals["repayment_consistency"] >= 60 else
        f"Repayment consistency is only {vitals['repayment_consistency']:.0f}% recently, moderating the score"
    )
    reasons.append(
        f"Stable, regular cash flow (regularity score {vitals['cash_flow_regularity']:.0f}/100)"
        if vitals["cash_flow_regularity"] >= 60 else
        f"Cash flow is irregular (regularity score {vitals['cash_flow_regularity']:.0f}/100)"
    )
    reasons.append(
        f"{years_in_business} years in business as a {sector_label.lower()} enterprise"
        if years_in_business >= 2 else
        f"Relatively new {sector_label.lower()} enterprise ({years_in_business} year(s) in operation)"
    )
    if cold_start:
        reasons.append(
            f"Limited own transaction history — score benchmarked against similar "
            f"{sector_label.lower()} enterprises in the sector cohort"
        )
    else:
        reasons.append(
            f"Digital transaction footprint is {'consistent' if digital_engagement >= 60 else 'inconsistent'} "
            f"(engagement score {digital_engagement:.0f}/100)"
        )

    return {
        "score": round(score, 1),
        "eligible_loan_amount": eligible,
        "confidence": confidence,
        "components": {k: round(v, 1) for k, v in components.items()},
        "weights": WEIGHTS,
        "reasons": reasons[:4],
    }
