"""
Generates ~40 mock rural micro-enterprises across 5 sectors, each with 18
months of synthetic monthly history (financial, digital-transaction-proxy,
market and climate signals), and loads them into the SQLite database.

No real personal data is used anywhere — names are generic business labels,
and "digital transaction proxies" are aggregate counts/scores, never
individual transaction records or identifiers.

Run directly:  python -m app.seed_data
"""
import random
from datetime import date

import numpy as np
from dateutil.relativedelta import relativedelta

from app.database import Base, engine, SessionLocal
from app.models import Enterprise, MonthlyRecord

RNG_SEED = 42
N_MONTHS = 18
PER_SECTOR = 8

# ---------------------------------------------------------------------------
# Sector definitions: seasonal cash-flow "shape" (12 monthly multipliers,
# index 0 = January), income scale, margin, and digital-transaction texture.
# Shapes are deliberately distinct per the product brief:
#   dairy        -> steady, near-flat, mild winter "flush" bump
#   poultry      -> moderate seasonality, monsoon dip, wedding/festival bump
#   food_processing -> harvest-lumpy, sharp post-harvest peaks
#   handicrafts  -> festival-season (Oct-Nov) spike, otherwise quiet
#   retail       -> moderate, broad festival + harvest-payday seasonality
# ---------------------------------------------------------------------------
SECTORS = {
    "dairy": {
        "label": "Dairy",
        "seasonal": [1.05, 1.05, 1.00, 0.95, 0.85, 0.85, 0.90, 0.95, 1.00, 1.05, 1.10, 1.10],
        "income_range": (32000, 68000),
        "expense_ratio": (0.55, 0.68),
        "txn_count_range": (70, 140),
        "noise_sd": 0.05,
    },
    "poultry": {
        "label": "Poultry",
        "seasonal": [1.00, 1.05, 1.15, 1.00, 0.90, 0.75, 0.70, 0.80, 0.95, 1.15, 1.25, 1.20],
        "income_range": (38000, 85000),
        "expense_ratio": (0.60, 0.75),
        "txn_count_range": (35, 75),
        "noise_sd": 0.08,
    },
    "food_processing": {
        "label": "Food Processing",
        "seasonal": [0.55, 0.55, 0.70, 1.65, 1.35, 0.55, 0.45, 0.45, 0.60, 1.85, 1.50, 0.70],
        "income_range": (30000, 78000),
        "expense_ratio": (0.62, 0.78),
        "txn_count_range": (18, 48),
        "noise_sd": 0.12,
    },
    "handicrafts": {
        "label": "Handicrafts",
        "seasonal": [0.55, 0.55, 0.65, 0.65, 0.55, 0.55, 0.65, 0.80, 1.05, 1.95, 2.15, 1.10],
        "income_range": (14000, 42000),
        "expense_ratio": (0.40, 0.55),
        "txn_count_range": (10, 35),
        "noise_sd": 0.14,
    },
    "retail": {
        "label": "Rural Retail",
        "seasonal": [0.85, 0.85, 1.10, 0.90, 0.85, 0.85, 0.90, 1.05, 1.00, 1.30, 1.40, 1.10],
        "income_range": (24000, 58000),
        "expense_ratio": (0.72, 0.85),
        "txn_count_range": (90, 220),
        "noise_sd": 0.07,
    },
}

# Normalize each seasonal curve to mean == 1.0 so income_range stays meaningful.
for _cfg in SECTORS.values():
    arr = np.array(_cfg["seasonal"], dtype=float)
    _cfg["seasonal"] = (arr / arr.mean()).tolist()

REGIONS = {
    "Maharashtra - Vidarbha": {"rain_base": 950, "monsoon_strength": 1.0, "temp_base": 27.5},
    "Bihar - Mithila": {"rain_base": 1200, "monsoon_strength": 1.15, "temp_base": 26.0},
    "Gujarat - Kutch": {"rain_base": 380, "monsoon_strength": 0.55, "temp_base": 29.0},
    "Telangana - Warangal": {"rain_base": 900, "monsoon_strength": 0.95, "temp_base": 28.0},
    "Jharkhand - Santhal Pargana": {"rain_base": 1150, "monsoon_strength": 1.1, "temp_base": 25.5},
    "Tamil Nadu - Coimbatore Rural": {"rain_base": 700, "monsoon_strength": 0.75, "temp_base": 27.0},
    "Odisha - Kalahandi": {"rain_base": 1350, "monsoon_strength": 1.2, "temp_base": 26.5},
    "Rajasthan - Marwar": {"rain_base": 320, "monsoon_strength": 0.45, "temp_base": 30.5},
}
REGION_NAMES = list(REGIONS.keys())

VILLAGE_NAMES = [
    "Sundarpur", "Kalyanpur", "Ratangiri", "Devgaon", "Amravati Khurd", "Bhagatpur",
    "Nandgaon", "Chandpura", "Lakshmipuram", "Shivnagar", "Harigarh", "Manpur",
    "Ramtek", "Godhra Rural", "Belapur", "Kishangarh", "Vijaynagar", "Tarapur",
    "Somnathpur", "Ganeshkhind", "Birpur", "Dharampur", "Anandgaon", "Malharpet",
]

SECTOR_NAME_SUFFIX = {
    "dairy": ["Dairy Cooperative", "Milk Producers Group", "Dairy Farm", "Dugdha Sangh"],
    "poultry": ["Poultry Farm", "Poultry Cooperative", "Layer Farm", "Broiler Unit"],
    "food_processing": ["Food Processing Unit", "Agro Processors", "Grain Mill", "Foods Collective"],
    "handicrafts": ["Handicrafts Collective", "Weavers Cooperative", "Artisans Group", "Craft Cluster"],
    "retail": ["Rural Retail Store", "Kirana Store", "General Store", "Provision Store"],
}

# Enterprises (by 0-based index within their sector) seeded with a visible
# stress trend, so the Early Warning Engine has clear Red flags to surface
# in the demo. Each gets a distinct narrative driver.
STRESS_PLAN = {
    ("dairy", 6): "climate_shock",
    ("poultry", 5): "market_shock",
    ("food_processing", 4): "combined",
    ("food_processing", 6): "repayment_stress",
    ("handicrafts", 3): "market_shock",
    ("handicrafts", 7): "climate_shock",
    ("retail", 2): "repayment_stress",
    ("retail", 5): "combined",
}


def month_range(n_months: int):
    """Last n_months full calendar months, ending the month before 'today'."""
    start_of_this_month = date.today().replace(day=1)
    months = [start_of_this_month - relativedelta(months=n) for n in range(n_months, 0, -1)]
    return months


def make_enterprise_name(sector: str, rng: random.Random) -> str:
    village = rng.choice(VILLAGE_NAMES)
    suffix = rng.choice(SECTOR_NAME_SUFFIX[sector])
    return f"{village} {suffix}"


def gen_climate_series(region: str, months: list, stressed: bool, rng: np.random.Generator):
    cfg = REGIONS[region]
    rainfall, temp_anom = [], []
    for i, m in enumerate(months):
        # India monsoon shape: heavy Jun-Sep, light otherwise.
        monsoon_month = m.month in (6, 7, 8, 9)
        base = cfg["rain_base"] / 12.0
        multiplier = 2.6 if monsoon_month else 0.35
        rain = base * multiplier * cfg["monsoon_strength"] * rng.normal(1.0, 0.15)
        rain = max(0.0, rain)
        anomaly = rng.normal(0.0, 0.5)
        # Inject a monsoon-deficit / heat-stress shock in the most recent
        # monsoon window (or last 4 months for non-monsoon-month case) for
        # climate-shock enterprises.
        if stressed and i >= len(months) - 5:
            if monsoon_month:
                rain *= rng.uniform(0.35, 0.6)  # deficit rainfall
            anomaly += rng.uniform(1.2, 2.6)  # heat anomaly
        rainfall.append(round(rain, 1))
        temp_anom.append(round(anomaly, 2))
    return rainfall, temp_anom


def gen_market_series(sector: str, months: list, stressed: bool, rng: np.random.Generator):
    idx = 100.0
    series = []
    for i, m in enumerate(months):
        drift = rng.normal(0, 1.8)
        idx = max(55.0, idx + drift)
        series.append(idx)
    if stressed:
        # Apply a sustained commodity/mandi price decline over the final
        # months (e.g. milk/grain/craft-input price index down).
        decline_len = 6
        decline_start = len(months) - decline_len
        cum = 1.0
        for i in range(decline_start, len(months)):
            cum *= rng.uniform(0.965, 0.985)
            series[i] = series[decline_start] * cum
    return [round(v, 1) for v in series]


def gen_enterprise_series(sector: str, months: list, stress_type: str | None,
                           rng: np.random.Generator):
    cfg = SECTORS[sector]
    n = len(months)
    base_income = rng.uniform(*cfg["income_range"])
    expense_ratio_base = rng.uniform(*cfg["expense_ratio"])
    is_stressed = stress_type is not None
    # Stress-plan enterprises always carry an active loan so repayment
    # irregularity is actually observable in due/paid amounts.
    has_loan = True if is_stressed else rng.random() < 0.75
    loan_principal = base_income * rng.uniform(2.5, 6.0) if has_loan else 0.0

    trend_factor = np.ones(n)
    repay_irregularity = np.full(n, rng.uniform(0.03, 0.12))
    regularity_base = rng.uniform(0.72, 0.93)
    decline_start = n - 6  # final 6 months carry the injected stress trend, if any

    if is_stressed:
        # Ramp to full severity by the midpoint of the window and hold --
        # models a shock (price crash / monsoon failure / missed payments)
        # rather than a slow drift, and keeps the trailing-6-month vitals
        # window (which averages, not just looks at the latest point) clearly
        # in stressed territory rather than diluted by a gentle early ramp.
        end_level = rng.uniform(0.28, 0.48)
        for i in range(decline_start, n):
            frac = min(1.0, ((i - decline_start + 1) / 6) * 2.2)
            trend_factor[i] = 1.0 - frac * (1.0 - end_level)
        if stress_type in ("repayment_stress", "combined"):
            for i in range(decline_start, n):
                frac = min(1.0, ((i - decline_start + 1) / 6) * 2.2)
                repay_irregularity[i] = min(0.85, repay_irregularity[i] + frac * 0.6)

    market_series = gen_market_series(sector, months, stress_type in ("market_shock", "combined"), rng)
    market_baseline = market_series[0]

    records = []
    if is_stressed:
        # Thinner cash buffers from the start -- these are enterprises already
        # closer to the edge, which is why the coming shock is visible rather
        # than absorbed.
        savings = base_income * rng.uniform(0.15, 0.3)
        balance = base_income * rng.uniform(0.05, 0.2)
    else:
        savings = base_income * rng.uniform(0.3, 0.9)
        balance = base_income * rng.uniform(0.2, 0.6)
    loan_outstanding = loan_principal

    for i, m in enumerate(months):
        seasonal_mult = cfg["seasonal"][m.month - 1]
        noise = rng.normal(1.0, cfg["noise_sd"])
        income = max(1500.0, base_income * seasonal_mult * trend_factor[i] * noise)

        exp_noise = rng.normal(1.0, 0.05)
        expenses = income * expense_ratio_base * exp_noise
        # market shock raises input costs / lowers realized price -> margin squeeze
        market_drag = market_baseline / max(market_series[i], 1e-6)
        if stress_type in ("market_shock", "combined") and market_series[i] < market_baseline:
            expenses *= min(1.35, 1.0 + 0.4 * (market_drag - 1.0))
        # Sticky/fixed costs (labour, rent, committed inputs) don't fall as
        # fast as revenue during a downturn -- this is what actually turns a
        # revenue dip into a cash-flow problem rather than just a smaller
        # (still-positive) profit.
        if is_stressed and i >= decline_start:
            frac = min(1.0, ((i - decline_start + 1) / 6) * 2.2)
            expenses += base_income * frac * rng.uniform(0.26, 0.42)

        net = income - expenses

        if loan_outstanding > 0:
            installment = loan_principal / 18.0
            due = min(installment, loan_outstanding)
            paid_fraction = max(0.0, 1.0 - repay_irregularity[i])
            paid = due * paid_fraction * rng.uniform(0.92, 1.0)
            loan_outstanding = max(0.0, loan_outstanding - paid)
        else:
            due, paid = 0.0, 0.0

        savings = max(0.0, savings + 0.06 * net + rng.normal(0, base_income * 0.01))
        balance = balance + net - paid + rng.normal(0, base_income * 0.02)
        balance = max(-base_income * 1.5, balance)  # allow overdraft to show through for stressed cases

        txn_count = int(max(3, rng.normal(
            np.mean(cfg["txn_count_range"]) * seasonal_mult, np.ptp(cfg["txn_count_range"]) * 0.15)))
        avg_value = (income / txn_count) * rng.uniform(0.85, 1.15)

        reg_score = regularity_base
        if stress_type is not None and i >= n - 6:
            frac = (i - (n - 6) + 1) / 6
            reg_score = regularity_base - frac * rng.uniform(0.25, 0.45)
        reg_score = float(np.clip(reg_score + rng.normal(0, 0.03), 0.05, 0.98))

        records.append(dict(
            month=m, savings=round(savings, 2), loan_outstanding=round(loan_outstanding, 2),
            repayment_due=round(due, 2), repayment_paid=round(paid, 2),
            income=round(income, 2), expenses=round(expenses, 2), balance=round(balance, 2),
            upi_txn_count=txn_count, upi_avg_value=round(avg_value, 2),
            upi_regularity_score=round(reg_score, 3),
            market_index=market_series[i],
        ))
    return records


def build_enterprises():
    rng_py = random.Random(RNG_SEED)
    rng_np = np.random.default_rng(RNG_SEED)
    months = month_range(N_MONTHS)

    enterprises = []
    for sector in SECTORS:
        for i in range(PER_SECTOR):
            region = rng_py.choice(REGION_NAMES)
            stress_type = STRESS_PLAN.get((sector, i))
            fin_records = gen_enterprise_series(sector, months, stress_type, rng_np)
            rainfall, temp_anom = gen_climate_series(
                region, months, stress_type in ("climate_shock", "combined"), rng_np)
            for rec, rain, tanom in zip(fin_records, rainfall, temp_anom):
                rec["rainfall_mm"] = rain
                rec["temp_anomaly_c"] = tanom

            enterprises.append(dict(
                name=make_enterprise_name(sector, rng_py),
                sector=sector,
                region=region,
                village=rng_py.choice(VILLAGE_NAMES),
                owner_gender=rng_py.choice(["Woman-led", "Man-led", "Joint"]),
                established_year=date.today().year - rng_py.randint(1, 15),
                records=fin_records,
                _stress_type=stress_type,
            ))
    return enterprises


def seed():
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)

    db = SessionLocal()
    try:
        enterprises = build_enterprises()
        for ent in enterprises:
            db_ent = Enterprise(
                name=ent["name"], sector=ent["sector"], region=ent["region"],
                village=ent["village"], owner_gender=ent["owner_gender"],
                established_year=ent["established_year"],
            )
            db_ent.records = [MonthlyRecord(**r) for r in ent["records"]]
            db.add(db_ent)
        db.commit()

        n_stressed = sum(1 for e in enterprises if e["_stress_type"] is not None)
        print(f"Seeded {len(enterprises)} enterprises "
              f"({PER_SECTOR} per sector x {len(SECTORS)} sectors), "
              f"{N_MONTHS} months each, {n_stressed} with injected stress trends.")
    finally:
        db.close()


if __name__ == "__main__":
    seed()
