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

      <div className="space-y-3">
        {isEV ? (
          /* Battery Indicator (EV) */
          <div className="rounded-xl bg-[#1C1917] px-4 py-3 text-white shadow-inner">
            <div className="flex items-center gap-3">
              <div className="flex items-center flex-1">
                <div className="flex-1 rounded-lg border-2 border-slate-500/80 p-1.5 bg-black/40">
                  <div className="grid grid-cols-10 gap-1 h-7">
                    {Array.from({ length: 10 }, (_, idx) => {
                      const threshold = (idx + 1) * 10;
                      const isFilled = fuelLevel >= threshold - 5;
                      const cellColor =
                        fuelLevel <= 20
                          ? "bg-rose-500 shadow-[0_0_8px_rgba(244,63,94,0.45)]"
                          : fuelLevel <= 50
                            ? "bg-amber-400 shadow-[0_0_8px_rgba(251,191,36,0.45)]"
                            : "bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.5)]";

                      return (
                        <button
                          key={threshold}
                          type="button"
                          disabled={readOnly}
                          onClick={() => {
                            if (!readOnly) onLevelChange?.(threshold);
                          }}
                          title={`${threshold}%`}
                          className={`h-full w-full rounded-[3px] transition-all duration-150 ${
                            isFilled ? cellColor : "bg-white/10"
                          } ${readOnly ? "cursor-default" : "cursor-pointer hover:opacity-90"}`}
                        />
                      );
                    })}
                  </div>
                </div>
                {/* Battery terminal cap */}
                <div className="w-2 h-5 rounded-r-md bg-slate-500/80 shrink-0" />
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <BatteryCharging size={16} className="text-emerald-400" />
                <span className="w-11 text-right text-[14px] font-bold text-emerald-300 tabular-nums leading-none">
                  {fuelLevel}%
                </span>
              </div>
            </div>
          </div>
        ) : (
          /* Digital Dashboard Fuel Gauge (E ... F) */
          <div className="rounded-xl bg-[#1C1917] px-4 py-3 text-white shadow-inner">
            <div className="flex items-end gap-2">
              <span className="text-[12px] font-black tracking-wider text-rose-400 leading-none pb-0.5">
                E
              </span>
              <div className="grid grid-cols-10 gap-1.5 flex-1 items-end h-8">
                {Array.from({ length: 10 }, (_, idx) => {
                  const threshold = (idx + 1) * 10;
                  const isFilled = fuelLevel >= threshold - 5;
                  const barHeight = 45 + idx * 5.5;
                  const activeColor =
                    idx < 2
                      ? "bg-rose-500 shadow-[0_0_8px_rgba(244,63,94,0.45)]"
                      : idx < 5
                        ? "bg-amber-400 shadow-[0_0_8px_rgba(251,191,36,0.45)]"
                        : "bg-[#EA580C] shadow-[0_0_8px_rgba(234,88,12,0.45)]";

                  return (
                    <button
                      key={threshold}
                      type="button"
                      disabled={readOnly}
                      onClick={() => {
                        if (!readOnly) onLevelChange?.(threshold);
                      }}
                      title={`${threshold}%`}
                      style={{ height: `${barHeight}%` }}
                      className={`w-full rounded-[3px] transition-all duration-150 ${
                        isFilled ? activeColor : "bg-white/15"
                      } ${readOnly ? "cursor-default" : "cursor-pointer hover:opacity-90"}`}
                    />
                  );
                })}
              </div>
              <span className="text-[12px] font-black tracking-wider text-emerald-400 leading-none pb-0.5">
                F
              </span>
              <span className="w-12 text-right text-[14px] font-bold text-amber-300 tabular-nums leading-none pb-0.5">
                {fuelLevel}%
              </span>
            </div>
          </div>
        )}

        {/* Slider tetap tersedia untuk atur level dengan presisi */}
        {!readOnly && onLevelChange && (
          <>
            <div className="flex items-center gap-3">
              <input
                type="range"
                min={0}
                max={100}
                step={5}
                value={fuelLevel}
                onChange={(e) => onLevelChange(Number(e.target.value))}
                className="flex-1 accent-[#EA580C] cursor-pointer"
              />
            </div>

            <div className="flex items-center justify-between pt-0.5">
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
          </>
        )}
      </div>
    </div>
  );
}
