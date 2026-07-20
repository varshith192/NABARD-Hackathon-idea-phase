"""GramSetu AI backend: FastAPI app exposing the enterprise portfolio, cash
flow forecasts, early-warning risk scores, credit readiness scores and the
what-if simulator."""
from datetime import date

from fastapi import Depends, FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session

from app.database import Base, engine, get_db
from app.engine import credit as credit_engine
from app.engine import risk as risk_engine
from app.engine import simulate as simulate_engine
from app.engine.common import enterprise_dataframe
from app.engine.forecast import forecast_cashflow
from app.engine.vitals import compute_vitals
from app.models import Enterprise, MonthlyRecord
from app.schemas import EnterpriseCreate, RecordEntry, SimulateRequest
from app.seed_data import SECTORS

Base.metadata.create_all(bind=engine)

app = FastAPI(title="GramSetu AI API", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


def get_enterprise_or_404(enterprise_id: int, db: Session) -> Enterprise:
    ent = db.query(Enterprise).filter(Enterprise.id == enterprise_id).first()
    if ent is None:
        raise HTTPException(status_code=404, detail="Enterprise not found")
    return ent


def _sector_meta(sector: str) -> dict:
    cfg = SECTORS.get(sector, {})
    return {"sector": sector, "sector_label": cfg.get("label", sector.title())}


def compute_full_profile(db: Session, enterprise: Enterprise, horizon: int = 6) -> dict:
    df = enterprise_dataframe(enterprise)
    vitals = compute_vitals(df, enterprise.sector)
    forecast = forecast_cashflow(db, enterprise, horizon=horizon)
    risk = risk_engine.compute_risk(db, enterprise, vitals, forecast)
    credit = credit_engine.compute_credit_readiness(enterprise, vitals, risk, forecast)
    return {"vitals": vitals, "forecast": forecast, "risk": risk, "credit_readiness": credit}


@app.get("/")
def root():
    return {"service": "GramSetu AI", "status": "ok"}


@app.get("/enterprises")
def list_enterprises(db: Session = Depends(get_db)):
    enterprises = db.query(Enterprise).order_by(Enterprise.id).all()
    out = []
    for ent in enterprises:
        df = enterprise_dataframe(ent)
        vitals = compute_vitals(df, ent.sector)
        # Same horizon as the detail/risk endpoints -- a shorter window here
        # would hide shortfalls landing in month 4-6 and understate risk.
        forecast = forecast_cashflow(db, ent, horizon=6)
        risk = risk_engine.compute_risk(db, ent, vitals, forecast)
        top_driver = risk["top_drivers"][0]["message"] if risk["top_drivers"] else None
        out.append({
            "id": ent.id, "name": ent.name, **_sector_meta(ent.sector),
            "region": ent.region, "village": ent.village, "owner_gender": ent.owner_gender,
            "established_year": ent.established_year,
            "months_of_history": vitals["months_of_history"],
            "risk_score": risk["score"], "risk_level": risk["level"],
            "earliest_shortfall_days": risk["earliest_shortfall_days"],
            "top_driver_message": top_driver,
            "latest_balance": vitals["latest_balance"],
            "avg_monthly_income_recent": vitals["avg_monthly_income_recent"],
        })
    return out


@app.post("/enterprises", status_code=201)
def create_enterprise(payload: EnterpriseCreate, db: Session = Depends(get_db)):
    if payload.sector not in SECTORS:
        raise HTTPException(status_code=400, detail=f"Unknown sector '{payload.sector}'. "
                                                      f"Choose one of {list(SECTORS.keys())}")
    ent = Enterprise(
        name=payload.name, sector=payload.sector, region=payload.region, village=payload.village,
        owner_gender=payload.owner_gender, established_year=payload.established_year or date.today().year,
    )
    db.add(ent)
    db.commit()
    db.refresh(ent)
    # No monthly records yet -> the forecast/risk engines fall back to pure
    # sector-cohort behaviour, demonstrating the cold-start path end to end.
    profile = compute_full_profile(db, ent)
    return {
        "id": ent.id, "name": ent.name, **_sector_meta(ent.sector),
        "region": ent.region, "village": ent.village, "owner_gender": ent.owner_gender,
        "established_year": ent.established_year, **profile,
    }


@app.get("/enterprises/{enterprise_id}")
def get_enterprise(enterprise_id: int, db: Session = Depends(get_db)):
    ent = get_enterprise_or_404(enterprise_id, db)
    df = enterprise_dataframe(ent)
    vitals = compute_vitals(df, ent.sector)
    history = [{
        "month": r.month.isoformat(), "savings": r.savings, "loan_outstanding": r.loan_outstanding,
        "repayment_due": r.repayment_due, "repayment_paid": r.repayment_paid,
        "income": r.income, "expenses": r.expenses, "balance": r.balance,
        "upi_txn_count": r.upi_txn_count, "upi_avg_value": r.upi_avg_value,
        "upi_regularity_score": r.upi_regularity_score, "market_index": r.market_index,
        "rainfall_mm": r.rainfall_mm, "temp_anomaly_c": r.temp_anomaly_c,
    } for r in sorted(ent.records, key=lambda r: r.month)]
    return {
        "id": ent.id, "name": ent.name, **_sector_meta(ent.sector),
        "region": ent.region, "village": ent.village, "owner_gender": ent.owner_gender,
        "established_year": ent.established_year,
        "vitals": vitals, "history": history,
    }


@app.get("/enterprises/{enterprise_id}/forecast")
def get_forecast(enterprise_id: int, horizon: int = 6, db: Session = Depends(get_db)):
    ent = get_enterprise_or_404(enterprise_id, db)
    horizon = max(3, min(horizon, 6))
    return forecast_cashflow(db, ent, horizon=horizon)


@app.get("/enterprises/{enterprise_id}/risk")
def get_risk(enterprise_id: int, db: Session = Depends(get_db)):
    ent = get_enterprise_or_404(enterprise_id, db)
    df = enterprise_dataframe(ent)
    vitals = compute_vitals(df, ent.sector)
    forecast = forecast_cashflow(db, ent, horizon=6)
    return risk_engine.compute_risk(db, ent, vitals, forecast)


@app.get("/enterprises/{enterprise_id}/credit-readiness")
def get_credit_readiness(enterprise_id: int, db: Session = Depends(get_db)):
    ent = get_enterprise_or_404(enterprise_id, db)
    df = enterprise_dataframe(ent)
    vitals = compute_vitals(df, ent.sector)
    forecast = forecast_cashflow(db, ent, horizon=6)
    risk = risk_engine.compute_risk(db, ent, vitals, forecast)
    return credit_engine.compute_credit_readiness(ent, vitals, risk, forecast)


@app.post("/enterprises/{enterprise_id}/simulate")
def simulate(enterprise_id: int, payload: SimulateRequest, db: Session = Depends(get_db)):
    ent = get_enterprise_or_404(enterprise_id, db)
    horizon = max(3, min(payload.horizon, 6))
    return simulate_engine.run_simulation(
        db, ent,
        commodity_price_delta=payload.commodity_price_delta,
        rainfall_delay_days=payload.rainfall_delay_days,
        repayment_delay_months=payload.repayment_delay_months,
        horizon=horizon,
    )


@app.post("/enterprises/{enterprise_id}/records")
def add_monthly_record(enterprise_id: int, payload: RecordEntry, db: Session = Depends(get_db)):
    """Simple data-entry endpoint backing the Enterprise App View's form.
    Appends/updates the current month's snapshot, carrying forward digital/
    market/climate signals from the latest existing record (or sensible
    defaults), then returns freshly recomputed vitals/risk/credit so the app
    can show an immediate alert."""
    ent = get_enterprise_or_404(enterprise_id, db)
    month = (payload.month or date.today()).replace(day=1)

    existing = (
        db.query(MonthlyRecord)
        .filter(MonthlyRecord.enterprise_id == ent.id, MonthlyRecord.month == month)
        .first()
    )
    last = max(ent.records, key=lambda r: r.month) if ent.records else None

    values = dict(
        savings=payload.savings, loan_outstanding=payload.loan_outstanding,
        repayment_due=payload.repayment_due, repayment_paid=payload.repayment_paid,
        income=payload.income, expenses=payload.expenses,
        balance=payload.savings + payload.income - payload.expenses - payload.repayment_paid,
        upi_txn_count=last.upi_txn_count if last else 20,
        upi_avg_value=last.upi_avg_value if last else (payload.income / 20 if payload.income else 0.0),
        upi_regularity_score=last.upi_regularity_score if last else 0.6,
        market_index=last.market_index if last else 100.0,
        rainfall_mm=last.rainfall_mm if last else 80.0,
        temp_anomaly_c=last.temp_anomaly_c if last else 0.0,
    )

    if existing:
        for k, v in values.items():
            setattr(existing, k, v)
    else:
        db.add(MonthlyRecord(enterprise_id=ent.id, month=month, **values))
    db.commit()
    db.refresh(ent)

    profile = compute_full_profile(db, ent)
    return {"id": ent.id, "name": ent.name, **_sector_meta(ent.sector), **profile}
