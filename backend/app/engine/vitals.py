"""
Feature engineering: turns an enterprise's raw monthly records into a set of
explainable "Financial Vitals". Each vital is scaled 0-100 (higher = healthier,
except *_exposure and *volatility where higher = riskier) so they can be
compared, plotted and fed straight into the risk/credit models.
"""
import numpy as np
import pandas as pd

from app.seed_data import SECTORS


def _cv(series: np.ndarray) -> float:
    """Coefficient of variation, guarded against a near-zero mean."""
    mean = np.mean(series)
    if abs(mean) < 1e-6:
        return 0.0
    return float(np.std(series) / abs(mean))


def _scale_inverse(cv: float, k: float = 3.0) -> float:
    """Map a coefficient-of-variation (0=stable, larger=unstable) onto a
    0-100 'goodness' score where 100 = perfectly stable."""
    return float(100 / (1 + k * cv))


def _empty_vitals() -> dict:
    """Neutral placeholder vitals for a brand-new enterprise with zero months
    of history (e.g. just created via POST /enterprises). The forecast/risk
    engines fall back to pure sector-cohort behaviour in this case, so these
    values mainly exist to keep the API response shape consistent."""
    return {
        "cash_flow_regularity": 50.0, "income_volatility": 50.0, "seasonal_alignment": 50.0,
        "repayment_consistency": 100.0, "working_capital_runway_days": 0.0,
        "market_exposure": 0.0, "climate_exposure": 0.0,
        "market_change_pct_recent": 0.0, "rain_deficit_pct_recent": 0.0, "temp_anomaly_recent": 0.0,
        "avg_monthly_income_recent": 0.0, "avg_monthly_net_recent": 0.0,
        "latest_balance": 0.0, "latest_savings": 0.0, "latest_loan_outstanding": 0.0,
        "months_of_history": 0,
    }


def compute_vitals(df: pd.DataFrame, sector: str, window: int = 6) -> dict:
    """df: monthly records for ONE enterprise, sorted ascending by month.
    Vitals are computed over the trailing `window` months (or all available
    history if shorter than the window)."""
    if len(df) == 0:
        return _empty_vitals()
    df = df.sort_values("month").reset_index(drop=True)
    recent = df.tail(window) if len(df) >= 2 else df

    net = (recent["income"] - recent["expenses"]).to_numpy()
    income = recent["income"].to_numpy()

    # 1. Cash-flow regularity: stability of net cash flow + digital-payment cadence
    cashflow_cv = _cv(net)
    upi_regularity = float(recent["upi_regularity_score"].mean())
    cash_flow_regularity = float(np.clip(
        0.6 * _scale_inverse(cashflow_cv) + 0.4 * (upi_regularity * 100), 0, 100))

    # 2. Income volatility (higher = more volatile)
    income_volatility = float(np.clip(_cv(income) * 100, 0, 100))

    # 3. Seasonal alignment: correlation between the enterprise's recent income
    #    pattern and its sector's expected seasonal curve (low = deviating
    #    from the normal pattern for its business type).
    seasonal_curve = np.array(SECTORS[sector]["seasonal"])
    months_idx = df["month"].apply(lambda m: m.month - 1).to_numpy()
    expected = seasonal_curve[months_idx[-len(recent):]]
    if len(recent) >= 3 and np.std(income) > 1e-6 and np.std(expected) > 1e-6:
        corr = float(np.corrcoef(income, expected)[0, 1])
    else:
        corr = 0.5
    seasonal_alignment = float(np.clip((corr + 1) / 2 * 100, 0, 100))

    # 4. Repayment consistency: paid vs. due over the window
    due = float(recent["repayment_due"].sum())
    paid = float(recent["repayment_paid"].sum())
    if due > 1e-6:
        repayment_consistency = float(np.clip(paid / due, 0, 1.2) * 100)
    else:
        repayment_consistency = 100.0  # no active loan obligation this window

    # 5. Working-capital runway (days): balance vs. recent burn rate
    latest_balance = float(df["balance"].iloc[-1])
    avg_daily_net = float(np.mean(net)) / 30.0
    if avg_daily_net >= 0:
        runway_days = 365.0  # comfortably covered; capped for display
    else:
        runway_days = float(np.clip(latest_balance / abs(avg_daily_net), 0, 365)) if latest_balance > 0 else 0.0

    # 6. Market exposure: recent decline in the sector's commodity/mandi price index
    market = recent["market_index"].to_numpy()
    market_change_pct = float((market[-1] - market[0]) / market[0] * 100) if len(market) >= 2 and market[0] else 0.0
    market_exposure = float(np.clip(max(0.0, -market_change_pct) * 4, 0, 100))

    # 7. Climate exposure: rainfall deficit vs. the enterprise's own baseline + temp anomaly
    rainfall = recent["rainfall_mm"].to_numpy()
    full_rainfall = df["rainfall_mm"].to_numpy()
    baseline_rain = float(np.mean(full_rainfall)) if len(full_rainfall) else 0.0
    recent_rain = float(np.mean(rainfall))
    rain_deficit_pct = float((baseline_rain - recent_rain) / baseline_rain * 100) if baseline_rain > 1e-6 else 0.0
    temp_anom = float(recent["temp_anomaly_c"].mean())
    climate_exposure = float(np.clip(max(0.0, rain_deficit_pct) * 2 + max(0.0, temp_anom) * 15, 0, 100))

    return {
        "cash_flow_regularity": round(cash_flow_regularity, 1),
        "income_volatility": round(income_volatility, 1),
        "seasonal_alignment": round(seasonal_alignment, 1),
        "repayment_consistency": round(repayment_consistency, 1),
        "working_capital_runway_days": round(runway_days, 0),
        "market_exposure": round(market_exposure, 1),
        "climate_exposure": round(climate_exposure, 1),
        # raw context values, reused by risk/credit explainability
        "market_change_pct_recent": round(market_change_pct, 1),
        "rain_deficit_pct_recent": round(rain_deficit_pct, 1),
        "temp_anomaly_recent": round(temp_anom, 2),
        "avg_monthly_income_recent": round(float(np.mean(income)), 2),
        "avg_monthly_net_recent": round(float(np.mean(net)), 2),
        "latest_balance": round(latest_balance, 2),
        "latest_savings": round(float(df["savings"].iloc[-1]), 2),
        "latest_loan_outstanding": round(float(df["loan_outstanding"].iloc[-1]), 2),
        "months_of_history": int(len(df)),
    }
