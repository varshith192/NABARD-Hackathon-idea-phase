"""
Cash Flow Forecast Engine.

Approach (statsmodels-based, with a robust analytic fallback so a demo never
crashes on a short or noisy series):

1. Deseasonalize the enterprise's own net-cash-flow history using its
   sector's known seasonal curve, fit a trend (statsmodels Holt exponential
   smoothing, falling back to linear regression for very short series), then
   re-seasonalize the trend forward over the forecast horizon.
2. Build a "sector cohort" forecast: the average seasonal net-cash-flow
   shape across every enterprise in the same sector, rescaled to this
   enterprise's own income level.
3. Blend the two with a weight that ramps from 0 (pure cohort, i.e.
   "cold start") toward 1 (pure own-history) as the enterprise accumulates
   months of data — this is the sector-cohort cold-start mechanism required
   for brand-new enterprises with <3 months of history.
4. Propagate uncertainty from in-sample residual std (own model) blended
   with cohort dispersion, growing with the forecast horizon, into an
   80%-ish confidence band around the net cash flow and projected balance.
"""
from datetime import date

import numpy as np
import pandas as pd
from dateutil.relativedelta import relativedelta
from sqlalchemy.orm import Session

from app.models import Enterprise, MonthlyRecord
from app.seed_data import SECTORS

Z_BAND = 1.28  # ~80% confidence band


def _future_months(anchor_month: date, horizon: int) -> list:
    return [anchor_month + relativedelta(months=i) for i in range(1, horizon + 1)]


def _anchor_month(df: pd.DataFrame) -> date:
    if len(df):
        return df["month"].max()
    return date.today().replace(day=1) - relativedelta(months=1)


def get_cohort_profile(db: Session, sector: str) -> dict:
    """Average income/expense/net-std per calendar month-of-year across every
    enterprise in `sector`. Cached lightly is unnecessary at this data scale
    (a few hundred rows) so we just query fresh each time for simplicity."""
    rows = (
        db.query(MonthlyRecord)
        .join(Enterprise, Enterprise.id == MonthlyRecord.enterprise_id)
        .filter(Enterprise.sector == sector)
        .all()
    )
    if not rows:
        return {m: {"mean_income": 0.0, "mean_expenses": 0.0, "std_net": 1.0} for m in range(1, 13)}

    df = pd.DataFrame([{
        "month_of_year": r.month.month, "income": r.income, "expenses": r.expenses,
    } for r in rows])
    profile = {}
    for m in range(1, 13):
        sub = df[df["month_of_year"] == m]
        if len(sub) == 0:
            profile[m] = {"mean_income": float(df["income"].mean()),
                          "mean_expenses": float(df["expenses"].mean()),
                          "std_net": float((df["income"] - df["expenses"]).std() or 1.0)}
        else:
            net = sub["income"] - sub["expenses"]
            profile[m] = {"mean_income": float(sub["income"].mean()),
                          "mean_expenses": float(sub["expenses"].mean()),
                          "std_net": float(net.std() or max(1.0, abs(net.mean()) * 0.15))}
    profile["overall_avg_income"] = float(df["income"].mean())
    return profile


def _own_trend_forecast(df: pd.DataFrame, sector: str, horizon: int):
    """Deseasonalize -> fit trend -> reseasonalize. Returns (forecast[], std[])
    aligned with the `horizon` future months, or (None, None) if too little
    data to fit anything meaningful (n < 2)."""
    n = len(df)
    if n < 2:
        return None, None

    seasonal_curve = np.array(SECTORS[sector]["seasonal"])
    month_idx = df["month"].apply(lambda m: m.month - 1).to_numpy()
    net = (df["income"] - df["expenses"]).to_numpy()
    deseason = net / seasonal_curve[month_idx]

    anchor = df["month"].max()
    future = _future_months(anchor, horizon)
    future_idx = np.array([m.month - 1 for m in future])

    fitted_resid_std = float(np.std(deseason)) or max(1.0, abs(float(np.mean(deseason))) * 0.1)

    trend_forecast = None
    if n >= 4:
        try:
            from statsmodels.tsa.holtwinters import ExponentialSmoothing
            model = ExponentialSmoothing(deseason, trend="add", seasonal=None,
                                          initialization_method="estimated")
            fit = model.fit(optimized=True)
            trend_forecast = np.asarray(fit.forecast(horizon))
            resid = np.asarray(fit.fittedvalues) - deseason
            fitted_resid_std = float(np.std(resid)) or fitted_resid_std
        except Exception:
            trend_forecast = None

    if trend_forecast is None:
        # Robust fallback: simple linear regression on the deseasonalized series
        x = np.arange(n)
        if n >= 2 and np.std(x) > 0:
            slope, intercept = np.polyfit(x, deseason, 1)
        else:
            slope, intercept = 0.0, float(np.mean(deseason))
        future_x = np.arange(n, n + horizon)
        trend_forecast = slope * future_x + intercept
        resid = (slope * x + intercept) - deseason
        fitted_resid_std = float(np.std(resid)) or fitted_resid_std

    reseasonalized = trend_forecast * seasonal_curve[future_idx]
    std_h = np.array([fitted_resid_std * np.sqrt(1 + h) for h in range(horizon)])
    return reseasonalized, std_h


def _cohort_forecast(df: pd.DataFrame, sector: str, horizon: int, cohort_profile: dict):
    anchor = _anchor_month(df)
    future = _future_months(anchor, horizon)

    cohort_avg_income = cohort_profile.get("overall_avg_income", 1.0) or 1.0
    if len(df):
        own_avg_income = float(df["income"].mean())
    else:
        own_avg_income = cohort_avg_income
    scale = (own_avg_income / cohort_avg_income) if cohort_avg_income > 1e-6 else 1.0

    forecast, std_h = [], []
    for h, m in enumerate(future, start=1):
        prof = cohort_profile[m.month]
        net = (prof["mean_income"] - prof["mean_expenses"]) * scale
        std = prof["std_net"] * scale * np.sqrt(h)
        forecast.append(net)
        std_h.append(std)
    return np.array(forecast), np.array(std_h), future


def forecast_cashflow(db: Session, enterprise: Enterprise, horizon: int = 6) -> dict:
    """Blend own-history trend forecast with the sector-cohort seasonal
    pattern. Weight toward own history grows with months of data --
    the "sector-cohort cold-start" behaviour."""
    records = sorted(enterprise.records, key=lambda r: r.month)
    df = pd.DataFrame([{
        "month": r.month, "income": r.income, "expenses": r.expenses, "balance": r.balance,
    } for r in records])
    n_hist = len(df)

    cohort_profile = get_cohort_profile(db, enterprise.sector)
    cohort_net, cohort_std, future_months = _cohort_forecast(df, enterprise.sector, horizon, cohort_profile)

    own_net, own_std = _own_trend_forecast(df, enterprise.sector, horizon) if n_hist >= 2 else (None, None)

    if n_hist < 3 or own_net is None:
        weight_own = 0.0
    else:
        weight_own = float(np.clip((n_hist - 3) / 9.0, 0.15, 1.0))

    if own_net is None:
        blended_net = cohort_net
        blended_std = cohort_std
    else:
        blended_net = weight_own * own_net + (1 - weight_own) * cohort_net
        blended_std = weight_own * own_std + (1 - weight_own) * cohort_std

    start_balance = float(df["balance"].iloc[-1]) if n_hist else 0.0
    cum_net = np.cumsum(blended_net)
    projected_balance = start_balance + cum_net
    cum_std = np.array([np.sqrt(np.sum(blended_std[: h + 1] ** 2)) for h in range(horizon)])

    months_out = []
    for h, m in enumerate(future_months):
        months_out.append({
            "month": m.isoformat(),
            "net_cash_flow": round(float(blended_net[h]), 2),
            "net_cash_flow_lower": round(float(blended_net[h] - Z_BAND * blended_std[h]), 2),
            "net_cash_flow_upper": round(float(blended_net[h] + Z_BAND * blended_std[h]), 2),
            "projected_balance": round(float(projected_balance[h]), 2),
            "projected_balance_lower": round(float(projected_balance[h] - Z_BAND * cum_std[h]), 2),
            "projected_balance_upper": round(float(projected_balance[h] + Z_BAND * cum_std[h]), 2),
        })

    history_out = [{
        "month": r.month.isoformat(), "income": r.income, "expenses": r.expenses,
        "net_cash_flow": round(r.income - r.expenses, 2), "balance": r.balance,
    } for r in records]

    return {
        "history": history_out,
        "forecast": months_out,
        "cold_start": n_hist < 3,
        "months_of_history": n_hist,
        "own_data_weight": round(weight_own, 2),
        "model_note": (
            "Sector-cohort seasonal pattern (cold start)" if weight_own == 0 else
            f"Blend of own trend ({int(weight_own * 100)}%) and sector-cohort pattern "
            f"({int((1 - weight_own) * 100)}%)"
        ),
    }
