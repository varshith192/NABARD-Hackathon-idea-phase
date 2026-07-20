export type RiskLevel = "Green" | "Amber" | "Red";
export type Sector = "dairy" | "poultry" | "food_processing" | "handicrafts" | "retail";

export interface EnterpriseListItem {
  id: number;
  name: string;
  sector: Sector;
  sector_label: string;
  region: string;
  village: string;
  owner_gender: string | null;
  established_year: number | null;
  months_of_history: number;
  risk_score: number;
  risk_level: RiskLevel;
  earliest_shortfall_days: number | null;
  top_driver_message: string | null;
  latest_balance: number;
  avg_monthly_income_recent: number;
}

export interface Vitals {
  cash_flow_regularity: number;
  income_volatility: number;
  seasonal_alignment: number;
  repayment_consistency: number;
  working_capital_runway_days: number;
  market_exposure: number;
  climate_exposure: number;
  market_change_pct_recent: number;
  rain_deficit_pct_recent: number;
  temp_anomaly_recent: number;
  avg_monthly_income_recent: number;
  avg_monthly_net_recent: number;
  latest_balance: number;
  latest_savings: number;
  latest_loan_outstanding: number;
  months_of_history: number;
}

export interface MonthlyRecordOut {
  month: string;
  savings: number;
  loan_outstanding: number;
  repayment_due: number;
  repayment_paid: number;
  income: number;
  expenses: number;
  balance: number;
  upi_txn_count: number;
  upi_avg_value: number;
  upi_regularity_score: number;
  market_index: number;
  rainfall_mm: number;
  temp_anomaly_c: number;
}

export interface EnterpriseDetail {
  id: number;
  name: string;
  sector: Sector;
  sector_label: string;
  region: string;
  village: string;
  owner_gender: string | null;
  established_year: number | null;
  vitals: Vitals;
  history: MonthlyRecordOut[];
}

export interface ForecastHistoryPoint {
  month: string;
  income: number;
  expenses: number;
  net_cash_flow: number;
  balance: number;
}

export interface ForecastPoint {
  month: string;
  net_cash_flow: number;
  net_cash_flow_lower: number;
  net_cash_flow_upper: number;
  projected_balance: number;
  projected_balance_lower: number;
  projected_balance_upper: number;
}

export interface ForecastResult {
  history: ForecastHistoryPoint[];
  forecast: ForecastPoint[];
  cold_start: boolean;
  months_of_history: number;
  own_data_weight: number;
  model_note: string;
}

export interface RiskDriver {
  driver: string;
  message: string;
  contribution: number;
}

export interface RiskComponents {
  liquidity_shortfall: number;
  volatility_risk: number;
  repayment_stress: number;
  market_shock: number;
  climate_shock: number;
}

export interface RiskResult {
  score: number;
  level: RiskLevel;
  components: RiskComponents;
  weights: RiskComponents;
  top_drivers: RiskDriver[];
  explainability_method: "shap" | "analytic_contribution";
  projected_min_balance: number;
  earliest_shortfall_days: number | null;
}

export interface CreditComponents {
  repayment_consistency: number;
  cash_flow_regularity: number;
  income_stability: number;
  business_vintage: number;
  digital_engagement: number;
  inverse_risk: number;
}

export interface CreditReadiness {
  score: number;
  eligible_loan_amount: number;
  confidence: "Low" | "Medium" | "High";
  components: CreditComponents;
  weights: CreditComponents;
  reasons: string[];
}

export interface SimulationScenario {
  commodity_price_delta: number;
  rainfall_delay_days: number;
  repayment_delay_months: number;
  horizon?: number;
}

export interface SimulationSide {
  forecast: ForecastResult;
  risk: RiskResult;
  credit_readiness: CreditReadiness;
}

export interface SimulationResult {
  scenario: SimulationScenario;
  before: SimulationSide;
  after: SimulationSide;
}

export interface CreateEnterprisePayload {
  name: string;
  sector: Sector;
  region: string;
  village: string;
  owner_gender?: string;
  established_year?: number;
}

export interface RecordEntryPayload {
  month?: string;
  savings: number;
  loan_outstanding: number;
  income: number;
  expenses: number;
  repayment_due?: number;
  repayment_paid?: number;
}

export interface FullProfile {
  id: number;
  name: string;
  sector: Sector;
  sector_label: string;
  vitals: Vitals;
  forecast: ForecastResult;
  risk: RiskResult;
  credit_readiness: CreditReadiness;
}
