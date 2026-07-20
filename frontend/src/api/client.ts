import type {
  CreateEnterprisePayload,
  CreditReadiness,
  EnterpriseDetail,
  EnterpriseListItem,
  ForecastResult,
  FullProfile,
  RecordEntryPayload,
  RiskResult,
  SimulationResult,
  SimulationScenario,
} from "./types";

const BASE_URL = import.meta.env.VITE_API_BASE_URL ?? "http://127.0.0.1:8000";

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE_URL}${path}`, {
    headers: { "Content-Type": "application/json" },
    ...options,
  });
  if (!res.ok) {
    const text = await res.text().catch(() => res.statusText);
    throw new Error(`${res.status} ${res.statusText}: ${text}`);
  }
  return res.json() as Promise<T>;
}

export const api = {
  listEnterprises: () => request<EnterpriseListItem[]>("/enterprises"),

  getEnterprise: (id: number) => request<EnterpriseDetail>(`/enterprises/${id}`),

  getForecast: (id: number, horizon = 6) =>
    request<ForecastResult>(`/enterprises/${id}/forecast?horizon=${horizon}`),

  getRisk: (id: number) => request<RiskResult>(`/enterprises/${id}/risk`),

  getCreditReadiness: (id: number) =>
    request<CreditReadiness>(`/enterprises/${id}/credit-readiness`),

  simulate: (id: number, scenario: SimulationScenario) =>
    request<SimulationResult>(`/enterprises/${id}/simulate`, {
      method: "POST",
      body: JSON.stringify(scenario),
    }),

  createEnterprise: (payload: CreateEnterprisePayload) =>
    request<FullProfile>("/enterprises", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  addRecord: (id: number, payload: RecordEntryPayload) =>
    request<FullProfile>(`/enterprises/${id}/records`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),
};
