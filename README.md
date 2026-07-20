# GramSetu AI

**AI-Driven Cash Flow Prediction & Risk Flagging for Rural Micro-Enterprises**
*Predict Early. Prevent Risk. Enable Credit.*

A working prototype built for a NABARD hackathon. It simulates 40 rural
micro-enterprises (dairy, poultry, food processing, handicrafts, rural
retail), forecasts their cash flow, flags liquidity/market/climate risk 30–60
days ahead with plain-language explanations, and produces an explainable
credit-readiness score — all backed by a real ML pipeline running on
synthetic data. No real personal data is used anywhere.

---

## Tech stack

| Layer      | Tech |
|------------|------|
| Frontend   | React + TypeScript + Vite, Tailwind CSS v4, Recharts, lucide-react, React Router |
| Backend    | FastAPI (Python), SQLite via SQLAlchemy |
| ML         | statsmodels (Holt exponential smoothing) for seasonal forecasting, scikit-learn `GradientBoostingRegressor` for the risk model, SHAP for explainability |

## Repository layout

```
backend/
  app/
    main.py            FastAPI app & all endpoints
    models.py           SQLAlchemy models (Enterprise, MonthlyRecord)
    database.py          SQLite engine/session
    schemas.py            Pydantic request schemas
    seed_data.py            Synthetic data generator (run this to (re)seed the DB)
    engine/
      vitals.py            Feature engineering -> "Financial Vitals"
      forecast.py           Cash-flow forecast engine + sector-cohort cold-start
      risk.py                 Early Warning composite risk score + SHAP explainability
      credit.py                 Credit Readiness score
      simulate.py                What-if scenario engine (before/after)
      common.py                    Shared helpers
  requirements.txt
frontend/
  src/
    api/              Typed API client + TypeScript types
    components/     Charts, gauges, panels, cards, badges
    pages/         Landing, Dashboard, EnterpriseDetail, EnterpriseAppHome, EnterpriseApp
    lib/          Formatting, risk styling, sector icons, suggestion generator
  package.json
README.md   <- you are here
```

---

## Setup — exact steps

You need **Python 3.11 or 3.12** (avoid brand-new Python releases — `shap`/`numba`
wheels lag behind) and **Node.js 18+**.

### 1. Backend

```bash
cd backend
python -m venv .venv

# Windows
.venv\Scripts\activate
# macOS/Linux
source .venv/bin/activate

pip install -r requirements.txt

# Generate the 40 synthetic enterprises + 18 months of history each
python -m app.seed_data

# Start the API (http://127.0.0.1:8000)
uvicorn app.main:app --reload --port 8000
```

Re-run `python -m app.seed_data` any time to reset to a clean demo dataset
(it drops and recreates the SQLite DB at `backend/app/data/gramsetu.db`).

### 2. Frontend

In a second terminal:

```bash
cd frontend
npm install
npm run dev
```

Open **http://localhost:5173**. The frontend talks to the API at
`http://127.0.0.1:8000` by default — override with a `VITE_API_BASE_URL` env
var (e.g. in a `.env` file) if you run the backend elsewhere.

That's it — **two commands, two terminals.**

---

## API endpoints

| Method | Path | Purpose |
|---|---|---|
| GET | `/enterprises` | Portfolio list with current risk status |
| GET | `/enterprises/{id}` | Full profile, Financial Vitals, monthly history |
| GET | `/enterprises/{id}/forecast?horizon=6` | 3–6 month cash-flow forecast with confidence band |
| GET | `/enterprises/{id}/risk` | Composite risk score, level, top-3 explainable drivers |
| GET | `/enterprises/{id}/credit-readiness` | Credit score, eligible loan amount, confidence, reasons |
| POST | `/enterprises/{id}/simulate` | What-if scenario → recalculated forecast/risk/credit (before & after) |
| POST | `/enterprises` | Create a new enterprise — demonstrates the cold-start path |
| POST | `/enterprises/{id}/records` | *(added beyond the spec)* Append a monthly data-entry snapshot — backs the Enterprise App View's data-entry form |

Interactive API docs: `http://127.0.0.1:8000/docs` once the backend is running.

---

## How the ML pipeline works

1. **Financial Vitals** (`engine/vitals.py`) — turns 18 months of raw
   financial/digital/market/climate records into seven explainable 0–100
   features: cash-flow regularity, income volatility, seasonal alignment,
   repayment consistency, working-capital runway (days), market exposure,
   climate exposure.

2. **Cash Flow Forecast Engine** (`engine/forecast.py`) — deseasonalizes the
   enterprise's own net-cash-flow history using its sector's seasonal curve,
   fits a trend with `statsmodels` Holt exponential smoothing (falling back
   to linear regression for short series), then re-seasonalizes forward.
   This is blended with a **sector-cohort forecast** — the average seasonal
   cash-flow shape across every enterprise in the same sector, rescaled to
   this enterprise's income level. The blend weight ramps from 0% (pure
   cohort — true cold start, e.g. a brand-new enterprise created via
   `POST /enterprises`) to 100% (pure own-history) as months of data
   accumulate. Confidence bands grow with the forecast horizon.

3. **Early Warning Engine** (`engine/risk.py`) — a 0–100 composite score from
   five weighted components (forecasted liquidity shortfall, volatility,
   repayment stress, market shock, climate shock), mapped to Green
   (<40) / Amber (40–70) / Red (≥70). A `GradientBoostingRegressor` is
   trained on the fly across the whole portfolio's Financial Vitals to
   reproduce the composite score, and `shap.TreeExplainer` extracts the
   top-3 signed feature contributions per enterprise, turned into
   plain-language messages (e.g. *"Dairy mandi/commodity price index down
   14% recently, squeezing margins"*). If SHAP/scikit-learn aren't
   available, it falls back to the exact analytic weighted contribution of
   each component — the composite score is a transparent weighted sum, so
   this fallback is never wrong, just less "ML-flavoured."

4. **Credit Readiness Score** (`engine/credit.py`) — blends repayment
   consistency, cash-flow regularity, income stability, business vintage,
   digital-transaction engagement, and the inverse of the risk score into a
   0–100 score, an indicative eligible loan amount, a Low/Medium/High
   confidence label (driven by months of history / cold-start status), and
   3–4 supporting reasons.

5. **What-If Simulator** (`engine/simulate.py`) — accepts
   `commodity_price_delta` (%), `rainfall_delay_days`, and
   `repayment_delay_months`, applies them to the forecast and Financial
   Vitals (revenue elasticity for price shocks, a sector-weighted near-term
   income shock for climate delays, a repayment-consistency penalty for
   deferrals), and re-runs the risk and credit engines — returning a full
   `before`/`after` pair the UI renders as a live delta.

All ML code is commented inline to explain *why*, not just *what*, for
judges reading the source.

---

## Simulated data

`backend/app/seed_data.py` generates 8 enterprises per sector × 5 sectors =
**40 enterprises**, each with **18 months** of history: savings, loan
outstanding, repayments, income, expenses, running balance; UPI transaction
count/average value/regularity score (aggregate patterns only — never
individual transactions or identifiers); a sector commodity/mandi price
index; and monthly rainfall + temperature anomaly for one of 8 fictional
regions. Each sector has a distinct seasonal cash-flow shape (dairy: steady
with a mild winter flush; poultry: monsoon dip + wedding-season bump; food
processing: harvest-lumpy peaks; handicrafts: sharp Oct–Nov festival spike;
retail: broad festival + harvest-payday seasonality). **8 enterprises** carry
a deliberately injected stress trend (market shock / climate shock /
repayment stress / combined) in their final 6 months, so Amber/Red risk
flags are reliably visible in the demo. The random seed is fixed, so re-
running `seed_data.py` reproduces the same dataset every time.

---

## Demo script (~3 minutes)

1. **Landing page** (`/`) — read the tagline, click **"Open Field-Officer
   Dashboard."**
2. **Dashboard** (`/dashboard`) — point out the risk heatmap (grouped by
   sector), the stat cards, and the **Action Queue** on the right
   (prioritized by risk score, with a one-line "why").
3. Click a **Red** enterprise from the heatmap or action queue (e.g. an
   *Amravati Khurd Foods Collective*-style food-processing enterprise).
4. On the **detail page**: point out the Financial Vitals strip, the Cash
   Flow Forecast chart (history → dashed projection with a shaded confidence
   band, a "Today" marker), the Early Warning panel's **top-3 SHAP-driven
   drivers** in plain language, and the Credit Readiness card (score gauge,
   indicative loan amount, reasons).
5. **What-If Simulator** — drag the *Commodity Price* slider down (or the
   *Repayment Deferral* slider up) and watch the forecast chart, risk score,
   and credit score update live, with a before → after delta strip appearing
   above the chart.
6. Switch to the **Enterprise App View** (`/app`) — pick a business, show the
   large color-coded risk alert, the 3 plain-language suggestions, the
   personal credit score, and the simple data-entry form. Submit a bad
   month's numbers and watch the alert and score update instantly.

---

## Non-functional notes

- **Offline-first in spirit**: the frontend only ever talks to the local
  FastAPI backend — no external network calls are made at demo/runtime. In
  production, an **SMS/USSD gateway** would sit in front of the
  `POST /enterprises/{id}/records` and alert-delivery paths for
  enterprises without smartphones, and the forecast/risk models would be
  exported (e.g. via `skl2onnx` / ONNX Runtime, or TensorFlow Lite) to run
  **on-device** on a field officer's phone/tablet for low-connectivity
  areas — the current `engine/` modules are already pure functions over a
  DataFrame of vitals, which makes that export straightforward.
- No real personal data is used or required anywhere — all enterprises,
  names, villages and transaction patterns are synthetic.
