"""Pydantic request/response schemas. Engine outputs (forecast/risk/credit
dicts) are already JSON-safe and returned as-is by the API layer rather than
re-declared here, to avoid duplicating the engine's own data shapes."""
from datetime import date
from typing import Optional

from pydantic import BaseModel, Field


class EnterpriseCreate(BaseModel):
    name: str
    sector: str = Field(..., description="dairy | poultry | food_processing | handicrafts | retail")
    region: str
    village: str
    owner_gender: Optional[str] = "Joint"
    established_year: Optional[int] = None


class SimulateRequest(BaseModel):
    commodity_price_delta: float = 0.0  # percent, e.g. -12 = price down 12%
    rainfall_delay_days: float = 0.0  # days of monsoon delay/deficit
    repayment_delay_months: int = 0  # months of requested repayment deferral
    horizon: int = 6


class RecordEntry(BaseModel):
    month: Optional[date] = None  # defaults to the current month
    savings: float = 0.0
    loan_outstanding: float = 0.0
    income: float = 0.0
    expenses: float = 0.0
    repayment_due: float = 0.0
    repayment_paid: float = 0.0
