"""
What-if Simulator: applies hypothetical scenario adjustments on top of the
baseline forecast/vitals and re-runs the risk + credit-readiness engines, so
the API can return a clean before/after pair for the UI.

Scenario levers:
  - commodity_price_delta (%): moves the sector's output price. Applied as a
    revenue elasticity to forecasted net cash flow, and to market exposure.
  - rainfall_delay_days: a delayed/weak monsoon. Applied as a near-term
    income shock (sector-weighted) and raised climate exposure.
  - repayment_delay_months: enterprise defers loan installments. Frees up
    near-term cash (installment not paid) but raises repayment stress and
    lowers credit confidence.
"""
import numpy as np
from sqlalchemy.orm import Session

from app.engine import credit as credit_engine
from app.engine import risk as risk_engine
from app.engine.common import enterprise_dataframe
from app.engine.forecast import forecast_cashflow
from app.engine.vitals import compute_vitals
from app.models import Enterprise

CLIMATE_SENSITIVITY = {
    "dairy": 0.15, "poultry": 0.10, "food_processing": 0.18,
    "handicrafts": 0.05, "retail": 0.06,
}

REVENUE_ELASTICITY = 0.6  # % net cash-flow move per 1% commodity price move


def _apply_forecast_scenario(forecast_result: dict, vitals: dict, sector: str,
                              commodity_price_delta: float, rainfall_delay_days: float,
                              repayment_delay_months: int) -> dict:
    avg_income = max(1.0, vitals["avg_monthly_income_recent"])
    climate_sensitivity = CLIMATE_SENSITIVITY.get(sector, 0.08)
    approx_installment = vitals["latest_loan_outstanding"] / 12.0 if vitals["latest_loan_outstanding"] > 0 else 0.0

    price_shift = avg_income * REVENUE_ELASTICITY * (commodity_price_delta / 100.0)
    climate_shock_total = -(rainfall_delay_days / 30.0) * avg_income * climate_sensitivity

    adjusted_months = []
    running_shift = 0.0
    for h, m in enumerate(forecast_result["forecast"]):
        climate_taper = max(0.0, 1 - h * 0.5)  # felt mainly in the first 1-2 months
        month_shift = price_shift + climate_shock_total * climate_taper
        if h < repayment_delay_months:
            month_shift += approx_installment  # deferred installment frees up cash this month
        running_shift += month_shift

        adjusted_months.append({
            **m,
            "net_cash_flow": round(m["net_cash_flow"] + month_shift, 2),
            "net_cash_flow_lower": round(m["net_cash_flow_lower"] + month_shift, 2),
            "net_cash_flow_upper": round(m["net_cash_flow_upper"] + month_shift, 2),
            "projected_balance": round(m["projected_balance"] + running_shift, 2),
            "projected_balance_lower": round(m["projected_balance_lower"] + running_shift, 2),
            "projected_balance_upper": round(m["projected_balance_upper"] + running_shift, 2),
        })

    return {**forecast_result, "forecast": adjusted_months}


def _apply_vitals_scenario(vitals: dict, commodity_price_delta: float, rainfall_delay_days: float,
                            repayment_delay_months: int) -> dict:
    adjusted = dict(vitals)
    adjusted["market_exposure"] = float(np.clip(
        vitals["market_exposure"] - commodity_price_delta * 4, 0, 100))
    adjusted["market_change_pct_recent"] = round(
        vitals["market_change_pct_recent"] + commodity_price_delta, 1)

    adjusted["climate_exposure"] = float(np.clip(
        vitals["climate_exposure"] + rainfall_delay_days * 1.5, 0, 100))
    adjusted["rain_deficit_pct_recent"] = round(
        vitals["rain_deficit_pct_recent"] + rainfall_delay_days * 0.8, 1)

    if repayment_delay_months > 0:
        adjusted["repayment_consistency"] = float(np.clip(
            vitals["repayment_consistency"] - repayment_delay_months * 15, 0, 100))
    return adjusted


def run_simulation(db: Session, enterprise: Enterprise, commodity_price_delta: float = 0.0,
                    rainfall_delay_days: float = 0.0, repayment_delay_months: int = 0,
                    horizon: int = 6) -> dict:
    df = enterprise_dataframe(enterprise)
    base_vitals = compute_vitals(df, enterprise.sector)
    base_forecast = forecast_cashflow(db, enterprise, horizon=horizon)
    base_risk = risk_engine.compute_risk(db, enterprise, base_vitals, base_forecast)
    base_credit = credit_engine.compute_credit_readiness(enterprise, base_vitals, base_risk, base_forecast)

    adj_vitals = _apply_vitals_scenario(
        base_vitals, commodity_price_delta, rainfall_delay_days, repayment_delay_months)
    adj_forecast = _apply_forecast_scenario(
        base_forecast, base_vitals, enterprise.sector,
        commodity_price_delta, rainfall_delay_days, repayment_delay_months)

    avg_monthly_expenses = max(1.0, adj_vitals["avg_monthly_income_recent"] - adj_vitals["avg_monthly_net_recent"])
    liq_score, shortfall_month, min_balance = risk_engine._liquidity_shortfall_score(
        adj_forecast["forecast"], avg_monthly_expenses)
    components = {
        "liquidity_shortfall": liq_score,
        "volatility_risk": adj_vitals["income_volatility"],
        "repayment_stress": float(np.clip(100 - adj_vitals["repayment_consistency"], 0, 100)),
        "market_shock": adj_vitals["market_exposure"],
        "climate_shock": adj_vitals["climate_exposure"],
    }
    adj_risk = risk_engine.finalize_risk(db, enterprise, components, adj_vitals, shortfall_month, min_balance)
    adj_credit = credit_engine.compute_credit_readiness(enterprise, adj_vitals, adj_risk, adj_forecast)

    return {
        "scenario": {
            "commodity_price_delta": commodity_price_delta,
            "rainfall_delay_days": rainfall_delay_days,
            "repayment_delay_months": repayment_delay_months,
        },
        "before": {"forecast": base_forecast, "risk": base_risk, "credit_readiness": base_credit},
        "after": {"forecast": adj_forecast, "risk": adj_risk, "credit_readiness": adj_credit},
    }
