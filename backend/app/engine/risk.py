"""
Early Warning Engine.

Combines forecasted liquidity shortfall, income volatility, repayment
stress, market shock and climate shock into a single 0-100 composite risk
score, mapped to Green / Amber / Red. Explainability is provided by SHAP
values from a GradientBoostingRegressor trained (in-memory, on the fly) to
reproduce the composite score from the underlying Financial Vitals -- this
lets us report genuine per-enterprise feature attributions rather than just
re-stating the formula. If SHAP or sklearn are unavailable at runtime, we
fall back to the analytic weighted contribution of each component, which is
exact (the composite score IS that weighted sum) and always available.
"""
import numpy as np
import pandas as pd
from sqlalchemy.orm import Session

from app.models import Enterprise
from app.seed_data import SECTORS

# Composite score weights (sum to 1.0). Higher sub-score = riskier.
WEIGHTS = {
    "liquidity_shortfall": 0.35,
    "volatility_risk": 0.15,
    "repayment_stress": 0.20,
    "market_shock": 0.15,
    "climate_shock": 0.15,
}

DRIVER_LABELS = {
    "liquidity_shortfall": "Liquidity shortfall risk",
    "volatility_risk": "Income volatility",
    "repayment_stress": "Repayment irregularity",
    "market_shock": "Market / commodity price shock",
    "climate_shock": "Climate exposure",
}

_EXPLAINER_CACHE = {}


def _liquidity_shortfall_score(forecast_months: list, avg_monthly_expenses: float):
    """Looks at the central forecast for the first month the running balance
    dips below zero, and how deep it goes, to score 0(safe)-100(severe)."""
    if not forecast_months:
        return 0.0, None, 0.0
    shortfall_month = None
    min_balance = min(m["projected_balance"] for m in forecast_months)
    for h, m in enumerate(forecast_months):
        if m["projected_balance"] < 0:
            shortfall_month = h
            break
    if shortfall_month is None:
        # No outright negative balance forecast; still score based on how thin
        # the buffer gets relative to typical monthly expenses.
        buffer_ratio = min_balance / avg_monthly_expenses if avg_monthly_expenses > 1e-6 else 5.0
        score = float(np.clip(100 * (1 - buffer_ratio / 1.5), 0, 60))
        return score, None, min_balance
    # Sooner + deeper shortfall => higher score
    recency_score = max(0.0, 100 - shortfall_month * 15)
    depth_ratio = abs(min_balance) / avg_monthly_expenses if avg_monthly_expenses > 1e-6 else 1.0
    depth_score = float(np.clip(depth_ratio * 60, 0, 100))
    score = float(np.clip(0.55 * recency_score + 0.45 * depth_score, 0, 100))
    return score, shortfall_month, min_balance


def compute_risk_components(vitals: dict, forecast_result: dict) -> dict:
    avg_monthly_expenses = max(1.0, vitals["avg_monthly_income_recent"] - vitals["avg_monthly_net_recent"])
    liq_score, shortfall_month, min_balance = _liquidity_shortfall_score(
        forecast_result["forecast"], avg_monthly_expenses)

    components = {
        "liquidity_shortfall": liq_score,
        "volatility_risk": vitals["income_volatility"],
        "repayment_stress": float(np.clip(100 - vitals["repayment_consistency"], 0, 100)),
        "market_shock": vitals["market_exposure"],
        "climate_shock": vitals["climate_exposure"],
    }
    return components, shortfall_month, min_balance


def _score_to_level(score: float) -> str:
    if score >= 70:
        return "Red"
    if score >= 40:
        return "Amber"
    return "Green"


def _driver_message(key: str, vitals: dict, sector: str, shortfall_month) -> str:
    sector_label = SECTORS.get(sector, {}).get("label", sector.title())
    if key == "liquidity_shortfall":
        if shortfall_month is not None:
            days = (shortfall_month + 1) * 30
            return (f"Forecast shows cash balance turning negative in ~{days} days "
                    f"(runway currently ~{int(vitals['working_capital_runway_days'])} days).")
        return f"Working-capital buffer is thin — runway currently ~{int(vitals['working_capital_runway_days'])} days."
    if key == "volatility_risk":
        return f"Monthly income is highly volatile (swings ~{vitals['income_volatility']:.0f}% around average)."
    if key == "repayment_stress":
        return f"Repayment irregularity rising — only {vitals['repayment_consistency']:.0f}% of dues paid on time recently."
    if key == "market_shock":
        pct = vitals["market_change_pct_recent"]
        return f"{sector_label} mandi/commodity price index down {abs(pct):.0f}% recently, squeezing margins."
    if key == "climate_shock":
        if vitals["rain_deficit_pct_recent"] > vitals["temp_anomaly_recent"] * 10:
            return f"Monsoon deficit of ~{vitals['rain_deficit_pct_recent']:.0f}% versus normal in the region this season."
        return f"Unusual heat anomaly (+{vitals['temp_anomaly_recent']:.1f}°C) in the region affecting output."
    return DRIVER_LABELS.get(key, key)


def _analytic_top_drivers(components: dict, vitals: dict, sector: str, shortfall_month, n=3):
    contributions = {k: WEIGHTS[k] * v for k, v in components.items()}
    ranked = sorted(contributions.items(), key=lambda kv: kv[1], reverse=True)[:n]
    return [{
        "driver": DRIVER_LABELS[k],
        "message": _driver_message(k, vitals, sector, shortfall_month),
        "contribution": round(float(v), 1),
    } for k, v in ranked]


def _build_training_frame(db: Session):
    """One row per enterprise: current Financial Vitals -> current composite
    risk score, used purely to train the SHAP explainer model."""
    from app.engine.vitals import compute_vitals
    from app.engine.forecast import forecast_cashflow
    from app.engine.common import enterprise_dataframe

    rows = []
    enterprises = db.query(Enterprise).all()
    for ent in enterprises:
        if not ent.records:
            continue
        df = enterprise_dataframe(ent)
        v = compute_vitals(df, ent.sector)
        fc = forecast_cashflow(db, ent, horizon=6)
        components, _, _ = compute_risk_components(v, fc)
        feature_row = {k: components[k] for k in WEIGHTS}
        feature_row["_score"] = sum(WEIGHTS[k] * components[k] for k in WEIGHTS)
        rows.append(feature_row)
    return pd.DataFrame(rows)


def _get_explainer(db: Session):
    if "model" in _EXPLAINER_CACHE:
        return _EXPLAINER_CACHE
    try:
        import shap
        from sklearn.ensemble import GradientBoostingRegressor

        frame = _build_training_frame(db)
        feature_names = list(WEIGHTS.keys())
        X = frame[feature_names].to_numpy()
        y = frame["_score"].to_numpy()
        model = GradientBoostingRegressor(n_estimators=80, max_depth=3, random_state=42)
        model.fit(X, y)
        explainer = shap.TreeExplainer(model)
        _EXPLAINER_CACHE.update({"model": model, "explainer": explainer, "feature_names": feature_names})
    except Exception:
        _EXPLAINER_CACHE.update({"model": None, "explainer": None, "feature_names": list(WEIGHTS.keys())})
    return _EXPLAINER_CACHE


def _shap_top_drivers(db: Session, components: dict, vitals: dict, sector: str, shortfall_month, n=3):
    cache = _get_explainer(db)
    if cache.get("explainer") is None:
        return None
    try:
        feature_names = cache["feature_names"]
        x = np.array([[components[f] for f in feature_names]])
        shap_values = cache["explainer"].shap_values(x)[0]
        # Rank by signed contribution (not |value|) so a factor that's
        # actively *lowering* risk never gets reported as a top risk driver.
        ranked_idx = np.argsort(-shap_values)[:n]
        drivers = []
        for i in ranked_idx:
            key = feature_names[i]
            drivers.append({
                "driver": DRIVER_LABELS[key],
                "message": _driver_message(key, vitals, sector, shortfall_month),
                "contribution": round(float(shap_values[i]), 1),
            })
        return drivers
    except Exception:
        return None


def finalize_risk(db: Session, enterprise: Enterprise, components: dict, vitals: dict,
                   shortfall_month, min_balance) -> dict:
    """Shared scoring + explainability tail, reused by both the standard risk
    endpoint and the what-if simulator (which passes in scenario-adjusted
    components/vitals instead of the baseline ones)."""
    score = float(np.clip(sum(WEIGHTS[k] * v for k, v in components.items()), 0, 100))
    level = _score_to_level(score)

    top_drivers = _shap_top_drivers(db, components, vitals, enterprise.sector, shortfall_month)
    explainability_method = "shap"
    if top_drivers is None:
        top_drivers = _analytic_top_drivers(components, vitals, enterprise.sector, shortfall_month)
        explainability_method = "analytic_contribution"

    days_ahead = (shortfall_month + 1) * 30 if shortfall_month is not None else None

    return {
        "score": round(score, 1),
        "level": level,
        "components": {k: round(v, 1) for k, v in components.items()},
        "weights": WEIGHTS,
        "top_drivers": top_drivers,
        "explainability_method": explainability_method,
        "projected_min_balance": round(float(min_balance), 2),
        "earliest_shortfall_days": days_ahead,
    }


def compute_risk(db: Session, enterprise: Enterprise, vitals: dict, forecast_result: dict) -> dict:
    components, shortfall_month, min_balance = compute_risk_components(vitals, forecast_result)
    return finalize_risk(db, enterprise, components, vitals, shortfall_month, min_balance)
