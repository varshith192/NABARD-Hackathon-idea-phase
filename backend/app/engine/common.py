"""Shared helpers used across the engine modules."""
import pandas as pd

from app.models import Enterprise


def enterprise_dataframe(enterprise: Enterprise) -> pd.DataFrame:
    """One row per month of history for `enterprise`, sorted ascending."""
    records = sorted(enterprise.records, key=lambda r: r.month)
    return pd.DataFrame([{
        "month": r.month, "income": r.income, "expenses": r.expenses, "balance": r.balance,
        "savings": r.savings, "loan_outstanding": r.loan_outstanding,
        "repayment_due": r.repayment_due, "repayment_paid": r.repayment_paid,
        "upi_txn_count": r.upi_txn_count, "upi_avg_value": r.upi_avg_value,
        "upi_regularity_score": r.upi_regularity_score, "market_index": r.market_index,
        "rainfall_mm": r.rainfall_mm, "temp_anomaly_c": r.temp_anomaly_c,
    } for r in records])
