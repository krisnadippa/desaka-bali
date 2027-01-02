"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Calendar, ChevronLeft, ChevronRight } from "lucide-react";
import { isRangeOccupyingDate } from "@/lib/rental-availability";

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

const SHORT_MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "Mei",
  "Jun",
  "Jul",
  "Agt",
  "Sep",
  "Okt",
  "Nov",
  "Des",
];

const WEEKDAYS = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];

function toIsoDate(year: number, monthIndex: number, day: number): string {
  return `${year}-${String(monthIndex + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function getTodayIso(): string {
  const now = new Date();
  return toIsoDate(now.getFullYear(), now.getMonth(), now.getDate());
}

function formatReadableDate(iso: string): string {
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return "";
  const [y, m, d] = iso.split("-").map(Number);
  return `${d} ${SHORT_MONTHS[m - 1]} ${y}`;
}

export interface DatePickerFieldProps {
  value: string;
  onChange: (value: string) => void;
  min?: string;
  placeholder?: string;
  variant?: "boxed" | "inline";
  align?: "left" | "right";
  bookedRanges?: { startDate: string; endDate: string }[];
  totalUnits?: number;
  allowPast?: boolean;
}

export default function DatePickerField({
  value,
  onChange,
  min,
  placeholder = "Pilih tanggal",
  variant = "boxed",
  align = "left",
  bookedRanges = [],
  totalUnits = 1,
  allowPast = false,
}: DatePickerFieldProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const todayIso = useMemo(() => getTodayIso(), []);
  const effectiveMin = min || (allowPast ? "" : todayIso);

  const [cursor, setCursor] = useState(() => {
    const base = value && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : todayIso;
    const [y, m] = base.split("-").map(Number);
    return { year: y, month: m - 1 };
  });

  useEffect(() => {
    if (value && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
      const [y, m] = value.split("-").map(Number);
      setCursor({ year: y, month: m - 1 });
    }
  }, [value]);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleEscape);
    };
  }, []);

  const isDateFull = (iso: string): boolean => {
    if (!bookedRanges.length) return false;
    let count = 0;
    for (const r of bookedRanges) {
      if (isRangeOccupyingDate(r, iso)) {
        count += 1;
      }
    }
    return count >= Math.max(1, totalUnits);
  };

  const firstWeekday = new Date(cursor.year, cursor.month, 1).getDay();
  const daysInMonth = new Date(cursor.year, cursor.month + 1, 0).getDate();
  const cells: (number | null)[] = [
    ...Array(firstWeekday).fill(null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ];

  const prevMonth = () =>
    setCursor((p) =>
      p.month === 0 ? { year: p.year - 1, month: 11 } : { year: p.year, month: p.month - 1 }
    );
  const nextMonth = () =>
    setCursor((p) =>
      p.month === 11 ? { year: p.year + 1, month: 0 } : { year: p.year, month: p.month + 1 }
    );

  return (
    <div ref={containerRef} className="relative w-full">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className={
          variant === "inline"
            ? "w-full flex items-center justify-between gap-2 bg-transparent border-0 p-0 text-left text-[14px] leading-[20px] font-semibold text-[#1C1917] tabular-nums focus:outline-none cursor-pointer"
            : "w-full flex items-center justify-between gap-2 rounded-xl border border-[#E7E5E4] bg-white px-3.5 py-2.5 text-left text-[13.5px] font-medium text-[#1C1917] hover:border-[#C2410C] focus:outline-none focus:border-[#C2410C] transition-colors cursor-pointer"
        }
      >
        <span className={value ? "text-[#1C1917]" : "text-[#A8A29E]"}>
          {value ? formatReadableDate(value) : placeholder}
        </span>
        <Calendar className="w-4 h-4 text-[#57534E] shrink-0" aria-hidden="true" />
      </button>

      {open && (
        <div
          className={`absolute top-full mt-2 z-50 w-[296px] rounded-2xl border border-[#E7E5E4] bg-white p-4 shadow-2xl ${
            align === "right" ? "right-0" : "left-0"
          }`}
        >
          {/* Month Header */}
          <div className="flex items-center justify-between mb-3">
            <button
              type="button"
              onClick={prevMonth}
              aria-label="Bulan sebelumnya"
              className="w-8 h-8 rounded-lg border border-[#E7E5E4] flex items-center justify-center text-[#1C1917] hover:bg-[#FAF9F6] hover:border-[#C2410C] transition-colors cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="font-[family-name:var(--font-plus-jakarta)] text-[14px] font-bold text-[#1C1917]">
              {MONTH_NAMES[cursor.month]} {cursor.year}
            </span>
            <button
              type="button"
              onClick={nextMonth}
              aria-label="Bulan berikutnya"
              className="w-8 h-8 rounded-lg border border-[#E7E5E4] flex items-center justify-center text-[#1C1917] hover:bg-[#FAF9F6] hover:border-[#C2410C] transition-colors cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          {/* Weekday Headers */}
          <div className="grid grid-cols-7 gap-1 text-center mb-1.5">
            {WEEKDAYS.map((d) => (
              <div
                key={d}
                className="text-[11px] font-semibold uppercase tracking-wider text-[#A8A29E] py-1"
              >
                {d}
              </div>
            ))}
          </div>

          {/* Days Grid */}
          <div className="grid grid-cols-7 gap-1 text-center">
            {cells.map((day, idx) => {
              if (day === null) return <div key={`e-${idx}`} className="h-9" />;
              const iso = toIsoDate(cursor.year, cursor.month, day);
              const isPastOrBelowMin = Boolean(effectiveMin && iso < effectiveMin);
              const isFull = isDateFull(iso);
              const disabled = isPastOrBelowMin || isFull;
              const isSelected = value === iso;
              const isToday = iso === todayIso;

              return (
                <button
                  key={iso}
                  type="button"
                  disabled={disabled}
                  onClick={() => {
                    onChange(iso);
                    setOpen(false);
                  }}
                  className={`h-9 rounded-xl text-[13px] font-semibold tabular-nums transition-all flex items-center justify-center ${
                    isSelected
                      ? "bg-[#EA580C] text-white shadow-sm"
                      : isFull
                        ? "bg-rose-50 text-rose-400 line-through cursor-not-allowed"
                        : isPastOrBelowMin
                          ? "text-slate-300 cursor-not-allowed"
                          : isToday
                            ? "bg-[#FEF3C7] text-[#C2410C] ring-1 ring-[#F59E0B]/40 hover:bg-[#EA580C] hover:text-white cursor-pointer"
                            : "text-[#1C1917] hover:bg-[#FEF9EC] hover:text-[#C2410C] cursor-pointer"
                  }`}
                >
                  {day}
                </button>
              );
            })}
          </div>

          {/* Footer Actions */}
          <div className="flex items-center justify-between pt-3 mt-3 border-t border-[#E7E5E4]/60 text-[12px] font-semibold">
            <button
              type="button"
              onClick={() => {
                onChange("");
                setOpen(false);
              }}
              className="text-[#57534E] hover:text-[#1C1917] cursor-pointer"
            >
              Hapus
            </button>
            <button
              type="button"
              disabled={todayIso < effectiveMin || isDateFull(todayIso)}
              onClick={() => {
                onChange(todayIso);
                setOpen(false);
              }}
              className="text-[#C2410C] hover:text-[#9A3412] disabled:opacity-40 cursor-pointer"
            >
              Hari ini
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
