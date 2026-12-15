"use client";

import { BatteryCharging, Fuel } from "lucide-react";
import { VehicleFuelType } from "@/lib/rental-agreement";

interface FuelIndicatorProps {
  vehicleType: VehicleFuelType;
  fuelLevel: number;
  onTypeChange?: (type: VehicleFuelType) => void;
  onLevelChange?: (level: number) => void;
  readOnly?: boolean;
}

const PRESETS = [0, 25, 50, 75, 100];

export default function FuelIndicator({
  vehicleType,
  fuelLevel,
  onTypeChange,
  onLevelChange,
  readOnly = false,
}: FuelIndicatorProps) {
  const isEV = vehicleType === "ev";

  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-[13px] font-semibold text-slate-700">
          {isEV ? "Level Baterai (EV)" : "Level BBM (Bensin)"}
        </span>

        {!readOnly && onTypeChange ? (
          <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5">
            <button
              type="button"
              onClick={() => onTypeChange("petrol")}
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-[12px] font-medium transition-colors cursor-pointer ${
                !isEV
                  ? "bg-orange-600 text-white"
                  : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              <Fuel size={13} />
              Bensin
            </button>
            <button
              type="button"
              onClick={() => onTypeChange("ev")}
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-[12px] font-medium transition-colors cursor-pointer ${
                isEV
                  ? "bg-orange-600 text-white"
                  : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              <BatteryCharging size={13} />
              Listrik (EV)
            </button>
          </div>
        ) : (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[12px] font-medium bg-orange-100 text-orange-700">
            {isEV ? <BatteryCharging size={13} /> : <Fuel size={13} />}
            {isEV ? "Listrik (EV)" : "Bensin"}
          </span>
        )}
      </div>

      <div className="space-y-2">
        <div className="flex items-center gap-3">
          <input
            type="range"
            min={0}
            max={100}
            step={5}
            disabled={readOnly}
            value={fuelLevel}
            onChange={(e) => onLevelChange?.(Number(e.target.value))}
            className="flex-1 accent-[#EA580C] cursor-pointer disabled:cursor-default"
          />
          <span className="w-14 text-right text-[14px] font-bold text-slate-800 tabular-nums">
            {fuelLevel}%
          </span>
        </div>

        <div className="w-full h-2.5 rounded-full bg-slate-200 overflow-hidden">
          <div
            style={{ width: `${Math.min(100, Math.max(0, fuelLevel))}%` }}
            className={`h-full rounded-full transition-all duration-200 ${
              fuelLevel <= 25
                ? "bg-rose-500"
                : fuelLevel <= 50
                  ? "bg-amber-500"
                  : "bg-[#EA580C]"
            }`}
          />
        </div>

        {!readOnly && onLevelChange && (
          <div className="flex items-center justify-between pt-1">
            {PRESETS.map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => onLevelChange(p)}
                className={`px-2 py-0.5 rounded text-[11px] font-semibold transition-colors cursor-pointer ${
                  fuelLevel === p
                    ? "bg-orange-600 text-white"
                    : "bg-white border border-slate-200 text-slate-600 hover:bg-orange-50"
                }`}
              >
                {p}%
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
