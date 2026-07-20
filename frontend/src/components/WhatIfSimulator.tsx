import { useEffect, useRef, useState } from "react";
import { CloudRain, RotateCcw, SlidersHorizontal, Wallet2 } from "lucide-react";
import { api } from "../api/client";
import type { SimulationResult } from "../api/types";

const DEFAULT_SCENARIO = { commodity_price_delta: 0, rainfall_delay_days: 0, repayment_delay_months: 0 };

export default function WhatIfSimulator({
  enterpriseId,
  onResult,
}: {
  enterpriseId: number;
  onResult: (result: SimulationResult | null) => void;
}) {
  const [scenario, setScenario] = useState(DEFAULT_SCENARIO);
  const [loading, setLoading] = useState(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isDefault =
    scenario.commodity_price_delta === 0 &&
    scenario.rainfall_delay_days === 0 &&
    scenario.repayment_delay_months === 0;

  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    if (isDefault) {
      onResult(null);
      return;
    }
    setLoading(true);
    debounceRef.current = setTimeout(() => {
      api
        .simulate(enterpriseId, { ...scenario, horizon: 6 })
        .then((res) => onResult(res))
        .catch(() => onResult(null))
        .finally(() => setLoading(false));
    }, 350);
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scenario, enterpriseId]);

  function reset() {
    setScenario(DEFAULT_SCENARIO);
  }

  return (
    <div className="bg-white border border-ink/8 rounded-2xl p-5">
      <div className="flex items-center justify-between mb-4">
        <h2 className="font-semibold text-ink flex items-center gap-1.5">
          <SlidersHorizontal size={16} className="text-forest" />
          What-If Simulator
        </h2>
        {!isDefault && (
          <button
            onClick={reset}
            className="inline-flex items-center gap-1 text-xs font-semibold text-ink/50 hover:text-forest"
          >
            <RotateCcw size={12} />
            Reset
          </button>
        )}
      </div>

      <div className="space-y-5">
        <Slider
          icon={Wallet2}
          label="Commodity / Mandi Price"
          value={scenario.commodity_price_delta}
          min={-30}
          max={30}
          step={1}
          format={(v) => `${v > 0 ? "+" : ""}${v}%`}
          onChange={(v) => setScenario((s) => ({ ...s, commodity_price_delta: v }))}
        />
        <Slider
          icon={CloudRain}
          label="Monsoon / Rainfall Delay"
          value={scenario.rainfall_delay_days}
          min={0}
          max={45}
          step={5}
          format={(v) => `${v} days`}
          onChange={(v) => setScenario((s) => ({ ...s, rainfall_delay_days: v }))}
        />
        <Slider
          icon={RotateCcw}
          label="Repayment Deferral Requested"
          value={scenario.repayment_delay_months}
          min={0}
          max={4}
          step={1}
          format={(v) => `${v} month${v === 1 ? "" : "s"}`}
          onChange={(v) => setScenario((s) => ({ ...s, repayment_delay_months: v }))}
        />
      </div>

      <p className="mt-4 text-[11px] text-ink/40 leading-snug">
        {loading
          ? "Recomputing forecast, risk score and credit readiness…"
          : isDefault
            ? "Move a slider to see how a market, climate or repayment shock would change this enterprise's outlook."
            : "Forecast, risk and credit readiness below reflect this scenario. Reset to return to the current outlook."}
      </p>
    </div>
  );
}

function Slider({
  icon: Icon,
  label,
  value,
  min,
  max,
  step,
  format,
  onChange,
}: {
  icon: typeof Wallet2;
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  format: (v: number) => string;
  onChange: (v: number) => void;
}) {
  return (
    <div>
      <div className="flex items-center justify-between mb-1.5">
        <span className="text-xs font-medium text-ink/65 flex items-center gap-1.5">
          <Icon size={13} className="text-ink/40" />
          {label}
        </span>
        <span className="text-xs font-bold text-forest tabular-nums">{format(value)}</span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full accent-forest"
      />
    </div>
  );
}
