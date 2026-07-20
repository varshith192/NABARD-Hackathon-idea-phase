"""SQLAlchemy ORM models for GramSetu AI.

Two tables: Enterprise (one row per rural micro-enterprise) and MonthlyRecord
(one row per enterprise per month, holding financial, digital-transaction,
market and climate signals). Denormalizing market/climate onto the monthly
record keeps the prototype's feature engineering a single dataframe join.
"""
from sqlalchemy import (
    Column, Integer, String, Float, Date, ForeignKey, DateTime, func
)
from sqlalchemy.orm import relationship

from app.database import Base


class Enterprise(Base):
    __tablename__ = "enterprises"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, nullable=False)
    sector = Column(String, nullable=False, index=True)  # dairy, poultry, food_processing, handicrafts, retail
    region = Column(String, nullable=False)
    village = Column(String, nullable=False)
    owner_gender = Column(String, nullable=True)  # aggregate demographic, not an identifier
    established_year = Column(Integer, nullable=True)
    created_at = Column(DateTime, server_default=func.now())

    records = relationship(
        "MonthlyRecord", back_populates="enterprise",
        cascade="all, delete-orphan", order_by="MonthlyRecord.month",
    )


class MonthlyRecord(Base):
    __tablename__ = "monthly_records"

    id = Column(Integer, primary_key=True, index=True)
    enterprise_id = Column(Integer, ForeignKey("enterprises.id"), nullable=False, index=True)
    month = Column(Date, nullable=False, index=True)  # first-of-month marker

    # --- financial records ---
    savings = Column(Float, default=0.0)
    loan_outstanding = Column(Float, default=0.0)
    repayment_due = Column(Float, default=0.0)
    repayment_paid = Column(Float, default=0.0)
    income = Column(Float, default=0.0)
    expenses = Column(Float, default=0.0)
    balance = Column(Float, default=0.0)  # running balance

    # --- digital transaction proxies (aggregate patterns only) ---
    upi_txn_count = Column(Integer, default=0)
    upi_avg_value = Column(Float, default=0.0)
    upi_regularity_score = Column(Float, default=0.0)  # 0-1

    # --- market intelligence ---
    market_index = Column(Float, default=100.0)  # sector commodity/mandi price index, base 100

    # --- climate ---
    rainfall_mm = Column(Float, default=0.0)
    temp_anomaly_c = Column(Float, default=0.0)

    enterprise = relationship("Enterprise", back_populates="records")
