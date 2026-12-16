"use client";

import { useMemo, useState } from "react";
import { CalendarDays, ChevronLeft, ChevronRight, Info } from "lucide-react";

export interface BookedDateRange {
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
}

interface VehicleAvailabilityCalendarProps {
  totalUnits: number;
  bookedRanges: BookedDateRange[];
  startDate: string;
  endDate: string;
  onChangeDates: (start: string, end: string) => void;
}

const MONTH_NAMES = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
];

const WEEKDAYS = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];

function toIsoDate(year: number, monthIndex: number, day: number): string {
  const m = String(monthIndex + 1).padStart(2, "0");
  const d = String(day).padStart(2, "0");
  return `${year}-${m}-${d}`;
}

function getTodayIso(): string {
  const now = new Date();
  return toIsoDate(now.getFullYear(), now.getMonth(), now.getDate());
}

export default function VehicleAvailabilityCalendar({
  totalUnits,
  bookedRanges,
  startDate,
  endDate,
  onChangeDates,
}: VehicleAvailabilityCalendarProps) {
  const safeTotalUnits = Math.max(1, totalUnits || 1);
  const todayIso = useMemo(() => getTodayIso(), []);

  const initialCursor = useMemo(() => {
    if (startDate && /^\d{4}-\d{2}-\d{2}$/.test(startDate)) {
      const [y, m] = startDate.split("-").map(Number);
      return { year: y, month: m - 1 };
    }
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth() };
  }, [startDate]);

  const [cursor, setCursor] = useState(initialCursor);
  const [rangeError, setRangeError] = useState("");

  const getBookedCountForDate = (iso: string): number => {
    let count = 0;
    for (const r of bookedRanges) {
      if (!r.startDate || !r.endDate) continue;
      if (r.startDate <= iso && iso <= r.endDate) {
        count += 1;
      }
    }
    return count;
  };

  const getRemainingForDate = (iso: string): number =>
    Math.max(0, safeTotalUnits - getBookedCountForDate(iso));

  const rangeHasFullDate = (fromIso: string, toIso: string): boolean => {
    const start = new Date(`${fromIso}T00:00:00`);
    const end = new Date(`${toIso}T00:00:00`);
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return false;
    const cur = new Date(start);
    while (cur <= end) {
      const iso = toIsoDate(cur.getFullYear(), cur.getMonth(), cur.getDate());
      if (getRemainingForDate(iso) <= 0) return true;
      cur.setDate(cur.getDate() + 1);
    }
    return false;
  };

  const minRemainingInRange = useMemo(() => {
    if (!startDate) return safeTotalUnits;
    const endIso = endDate && endDate >= startDate ? endDate : startDate;
    const start = new Date(`${startDate}T00:00:00`);
    const end = new Date(`${endIso}T00:00:00`);
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return safeTotalUnits;
    let minRem = safeTotalUnits;
    const cur = new Date(start);
    while (cur <= end) {
      const iso = toIsoDate(cur.getFullYear(), cur.getMonth(), cur.getDate());
      minRem = Math.min(minRem, getRemainingForDate(iso));
      cur.setDate(cur.getDate() + 1);
    }
    return minRem;
  }, [startDate, endDate, bookedRanges, safeTotalUnits]);

  const handleDayClick = (iso: string) => {
    if (iso < todayIso) return;
    if (getRemainingForDate(iso) <= 0) return;
    setRangeError("");

    if (!startDate || (startDate && endDate)) {
      onChangeDates(iso, "");
      return;
    }

    if (iso < startDate) {
      onChangeDates(iso, "");
      return;
    }

    if (rangeHasFullDate(startDate, iso)) {
      setRangeError(
        "Rentang tanggal melewati hari yang sudah Full Booked. Silakan pilih tanggal lain."
      );
      onChangeDates(iso, "");
      return;
    }

    onChangeDates(startDate, iso);
  };

  const prevMonth = () => {
    setCursor((prev) =>
      prev.month === 0
        ? { year: prev.year - 1, month: 11 }
        : { year: prev.year, month: prev.month - 1 }
    );
  };

  const nextMonth = () => {
    setCursor((prev) =>
      prev.month === 11
        ? { year: prev.year + 1, month: 0 }
        : { year: prev.year, month: prev.month + 1 }
    );
  };

  const firstWeekday = new Date(cursor.year, cursor.month, 1).getDay();
  const daysInMonth = new Date(cursor.year, cursor.month + 1, 0).getDate();

  const cells: (number | null)[] = [
    ...Array(firstWeekday).fill(null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ];

  return (
    <div className="rounded-2xl border border-[#E7E5E4] bg-white p-5 sm:p-6 shadow-sm space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="inline-flex items-center justify-center w-9 h-9 rounded-xl bg-[#FEF3C7] text-[#C2410C]">
            <CalendarDays className="w-5 h-5" />
          </span>
          <div>
            <h2 className="font-[family-name:var(--font-plus-jakarta)] text-[17px] font-bold text-[#1C1917]">
              Kalender Ketersediaan Unit
            </h2>
            <p className="text-[12.5px] text-[#57534E]">
              Total armada: <strong className="text-[#1C1917]">{safeTotalUnits} unit</strong> • Klik tanggal mulai &amp; selesai
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={prevMonth}
            aria-label="Bulan sebelumnya"
            className="w-9 h-9 rounded-xl border border-[#E7E5E4] flex items-center justify-center text-[#1C1917] hover:bg-[#FAF9F6] hover:border-[#C2410C] transition-colors cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <span className="min-w-[140px] text-center font-[family-name:var(--font-plus-jakarta)] text-[14px] font-bold text-[#1C1917]">
            {MONTH_NAMES[cursor.month]} {cursor.year}
          </span>
          <button
            type="button"
            onClick={nextMonth}
            aria-label="Bulan berikutnya"
            className="w-9 h-9 rounded-xl border border-[#E7E5E4] flex items-center justify-center text-[#1C1917] hover:bg-[#FAF9F6] hover:border-[#C2410C] transition-colors cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Legend */}
      <div className="flex flex-wrap items-center gap-4 text-[12px] text-[#57534E] bg-[#FAF9F6] px-3.5 py-2.5 rounded-xl border border-[#E7E5E4]/60">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-[#15803D]" />
          Tersedia ({safeTotalUnits} unit)
        </span>
        {safeTotalUnits > 1 && (
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#F59E0B]" />
            Terbatas (Sisa unit)
          </span>
        )}
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-rose-500" />
          Full Booked
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-[#EA580C]" />
          Dipilih
        </span>
      </div>

      {/* Weekday Labels */}
      <div className="grid grid-cols-7 gap-1.5 text-center">
        {WEEKDAYS.map((day) => (
          <div
            key={day}
            className="py-1 text-[11.5px] font-semibold uppercase tracking-wider text-[#A8A29E]"
          >
            {day}
          </div>
        ))}

        {cells.map((day, idx) => {
          if (day === null) {
            return <div key={`empty-${idx}`} className="min-h-[54px]" />;
          }

          const iso = toIsoDate(cursor.year, cursor.month, day);
          const isPast = iso < todayIso;
          const remaining = getRemainingForDate(iso);
          const isFull = remaining <= 0;
          const isPartial = !isFull && remaining < safeTotalUnits;

          const isStart = startDate === iso;
          const isEnd = endDate === iso;
          const isInRange =
            Boolean(startDate && endDate) && iso > startDate && iso < endDate;

          const disabled = isPast || isFull;

          let cellStyle =
            "bg-white border-[#E7E5E4] text-[#1C1917] hover:border-[#EA580C] hover:bg-[#FEF9EC]/60";
          let subLabel = safeTotalUnits > 1 ? `${remaining} unit` : "";

          if (isPast) {
            cellStyle = "bg-slate-50/70 border-transparent text-slate-300 cursor-not-allowed";
            subLabel = "";
          } else if (isFull) {
            cellStyle =
              "bg-rose-50 border-rose-200 text-rose-500 cursor-not-allowed";
            subLabel = "Full";
          } else if (isStart || isEnd) {
            cellStyle =
              "bg-[#EA580C] border-[#C2410C] text-white shadow-sm ring-2 ring-[#EA580C]/20";
            subLabel = isStart && isEnd ? "1 hari" : isStart ? "Mulai" : "Selesai";
          } else if (isInRange) {
            cellStyle = "bg-[#FEF3C7] border-[#F59E0B]/40 text-[#9A3412]";
            subLabel = isPartial ? `Sisa ${remaining}` : "Dipilih";
          } else if (isPartial) {
            cellStyle =
              "bg-amber-50 border-amber-200 text-amber-900 hover:border-[#EA580C]";
            subLabel = `Sisa ${remaining}`;
          }

          return (
            <button
              key={iso}
              type="button"
              disabled={disabled}
              onClick={() => handleDayClick(iso)}
              className={`min-h-[54px] rounded-xl border p-1.5 flex flex-col items-center justify-center gap-0.5 transition-all ${
                disabled ? "" : "cursor-pointer"
              } ${cellStyle}`}
            >
              <span
                className={`text-[13.5px] font-bold tabular-nums leading-none ${
                  isFull && !isPast ? "line-through" : ""
                }`}
              >
                {day}
              </span>
              {subLabel ? (
                <span
                  className={`text-[10px] font-semibold leading-none ${
                    isStart || isEnd
                      ? "text-white/95"
                      : isFull
                        ? "text-rose-600"
                        : isPartial
                          ? "text-amber-700"
                          : "text-[#15803D]"
                  }`}
                >
                  {subLabel}
                </span>
              ) : (
                !isPast && <span className="w-1.5 h-1.5 rounded-full bg-[#15803D]" />
              )}
            </button>
          );
        })}
      </div>

      {rangeError && (
        <div className="flex items-center gap-2 rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-[12.5px] text-rose-700">
          <Info className="w-4 h-4 shrink-0" />
          <span>{rangeError}</span>
        </div>
      )}

      {startDate && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#FEF9EC] border border-[#F59E0B]/30 px-4 py-2.5 text-[12.5px] text-[#1C1917]">
          <span>
            Tanggal dipilih:{" "}
            <strong className="text-[#C2410C]">
              {startDate}
              {endDate ? ` s/d ${endDate}` : " (pilih tanggal selesai)"}
            </strong>
          </span>
          <span className="font-semibold text-[#15803D]">
            Tersisa {minRemainingInRange} dari {safeTotalUnits} unit
          </span>
        </div>
      )}
    </div>
  );
}
