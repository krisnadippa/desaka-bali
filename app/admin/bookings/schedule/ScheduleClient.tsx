"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  AlertTriangle,
  CalendarDays,
  Car,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  ExternalLink,
  MapPin,
  MessageCircle,
  Search,
  X,
} from "lucide-react";
import { calculateLateFee, formatWhatsAppNumber } from "@/lib/rental-agreement";
import { formatRupiah } from "@/lib/admin-data";
import { CurrencyInput } from "@/components/admin/FormFields";
import { useToast } from "@/components/admin/Toast";
import DatePickerField from "@/components/DatePickerField";
import type { ScheduleEntry, ScheduleVehicle } from "./page";

type StatusFilter =
  | "all"
  | "to_deliver"
  | "to_pickup"
  | "with_driver"
  | "active"
  | "pending"
  | "overdue"
  | "returned";

const STATUS_META: Record<
  ScheduleEntry["status"],
  {
    label: string;
    barClass: string;
    badgeClass: string;
    dotClass: string;
  }
> = {
  pending: {
    label: "Menunggu ACC",
    barClass: "bg-amber-100 border-amber-400 text-amber-900 hover:bg-amber-200",
    badgeClass: "bg-amber-100 text-amber-800 border-amber-200",
    dotClass: "bg-amber-500",
  },
  to_deliver: {
    label: "Harus Dikirim",
    barClass: "bg-orange-100 border-orange-500 text-orange-950 hover:bg-orange-200",
    badgeClass: "bg-orange-100 text-orange-800 border-orange-300",
    dotClass: "bg-orange-500",
  },
  to_pickup: {
    label: "Harus Diambil / Kembali Hari Ini",
    barClass: "bg-teal-100 border-teal-500 text-teal-950 hover:bg-teal-200",
    badgeClass: "bg-teal-100 text-teal-800 border-teal-300",
    dotClass: "bg-teal-500",
  },
  with_driver: {
    label: "Dengan Driver",
    barClass: "bg-purple-100 border-purple-400 text-purple-950 hover:bg-purple-200",
    badgeClass: "bg-purple-100 text-purple-800 border-purple-200",
    dotClass: "bg-purple-500",
  },
  active: {
    label: "Sudah Dikirim (Nyambung)",
    barClass: "bg-sky-100 border-sky-400 text-sky-900 hover:bg-sky-200",
    badgeClass: "bg-sky-100 text-sky-800 border-sky-200",
    dotClass: "bg-sky-500",
  },
  overdue: {
    label: "Terlambat Kembali",
    barClass: "bg-red-100 border-red-500 text-red-900 hover:bg-red-200",
    badgeClass: "bg-red-100 text-red-800 border-red-200",
    dotClass: "bg-red-500",
  },
  returned: {
    label: "Sudah Kembali",
    barClass: "bg-emerald-100 border-emerald-400 text-emerald-900 hover:bg-emerald-200",
    badgeClass: "bg-emerald-100 text-emerald-800 border-emerald-200",
    dotClass: "bg-emerald-500",
  },
};

function addDays(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().slice(0, 10);
}

function diffDays(a: string, b: string): number {
  const [ya, ma, da] = a.split("-").map(Number);
  const [yb, mb, db] = b.split("-").map(Number);
  const utcA = Date.UTC(ya, ma - 1, da);
  const utcB = Date.UTC(yb, mb - 1, db);
  return Math.round((utcB - utcA) / 86400000);
}

function formatShortDate(dateStr: string): { dayName: string; dayNum: string; month: string } {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  const dayNames = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];
  const months = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
  return {
    dayName: dayNames[dt.getUTCDay()],
    dayNum: String(d).padStart(2, "0"),
    month: months[m - 1],
  };
}

function formatFullIndoDate(dateStr: string): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  const months = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
  return `${d} ${months[m - 1]} ${y}`;
}

/** Pack overlapping date ranges into non-overlapping horizontal lanes */
function packLanes(items: ScheduleEntry[]): ScheduleEntry[][] {
  const sorted = [...items].sort((a, b) =>
    a.startDate === b.startDate
      ? a.endDate.localeCompare(b.endDate)
      : a.startDate.localeCompare(b.startDate)
  );
  const lanes: ScheduleEntry[][] = [];
  for (const item of sorted) {
    let placed = false;
    for (const lane of lanes) {
      const last = lane[lane.length - 1];
      if (last.endDate < item.startDate) {
        lane.push(item);
        placed = true;
        break;
      }
    }
    if (!placed) {
      lanes.push([item]);
    }
  }
  return lanes;
}

export default function ScheduleClient({
  initialVehicles,
  initialEntries,
  todayDate,
  mode = "booking",
}: {
  initialVehicles: ScheduleVehicle[];
  initialEntries: ScheduleEntry[];
  todayDate: string;
  mode?: "booking" | "agreement";
}) {
  const { showToast } = useToast();
  const [entries, setEntries] = useState<ScheduleEntry[]>(initialEntries);
  const [windowStart, setWindowStart] = useState<string>(todayDate);
  const [rangeDays, setRangeDays] = useState<7 | 14 | 30>(7);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [onlyBooked, setOnlyBooked] = useState<boolean>(true);
  const [selectedVehicleId, setSelectedVehicleId] = useState<string>("all");
  const [selectedPlate, setSelectedPlate] = useState<string>("all");
  const [search, setSearch] = useState("");
  const [selectedEntry, setSelectedEntry] = useState<ScheduleEntry | null>(null);
  const [confirmReturnEntry, setConfirmReturnEntry] = useState<ScheduleEntry | null>(null);
  const [lateFeeInput, setLateFeeInput] = useState<number>(0);
  const [lateBreakdown, setLateBreakdown] = useState<string>("");
  const [busyId, setBusyId] = useState<string | null>(null);

  const days = useMemo(
    () => Array.from({ length: rangeDays }, (_, i) => addDays(windowStart, i)),
    [windowStart, rangeDays]
  );
  const windowEnd = days[days.length - 1];

  const plateFilterOptions = useMemo(() => {
    const set = new Set<string>();
    const targetVehicles =
      selectedVehicleId === "all"
        ? initialVehicles
        : initialVehicles.filter((v) => v.id === selectedVehicleId);
    for (const v of targetVehicles) {
      for (const p of v.plateNumbers || []) {
        if (p) set.add(p);
      }
    }
    for (const e of entries) {
      if (e.policeNumber) {
        if (
          selectedVehicleId === "all" ||
          e.vehicleId === selectedVehicleId ||
          targetVehicles.some((v) => v.name.toLowerCase() === e.vehicleName.toLowerCase())
        ) {
          set.add(e.policeNumber);
        }
      }
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [initialVehicles, entries, selectedVehicleId]);

  const filteredEntries = useMemo(() => {
    const q = search.trim().toLowerCase();
    return entries.filter((e) => {
      if (statusFilter !== "all" && e.status !== statusFilter) return false;
      if (selectedPlate !== "all") {
        if ((e.policeNumber || "").toUpperCase() !== selectedPlate.toUpperCase()) {
          return false;
        }
      }
      if (!q) return true;
      return [e.vehicleName, e.customerName, e.policeNumber, e.invoiceNumber]
        .filter(Boolean)
        .some((val) => String(val).toLowerCase().includes(q));
    });
  }, [entries, statusFilter, selectedPlate, search]);

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    const matchedIds = new Set<string>();

    const timelineRows: {
      rowKey: string;
      vehicle: ScheduleVehicle;
      plateLabel?: string;
      entries: ScheduleEntry[];
    }[] = [];

    for (const v of initialVehicles) {
      if (selectedVehicleId !== "all" && v.id !== selectedVehicleId) continue;

      const vEntries = filteredEntries.filter((e) => {
        const matchId = e.vehicleId && e.vehicleId === v.id;
        const matchName =
          !e.vehicleId && e.vehicleName.toLowerCase() === v.name.toLowerCase();
        if (matchId || matchName) {
          matchedIds.add(e.id);
          return true;
        }
        return false;
      });

      const vehicleMatchesSearch =
        !q ||
        v.name.toLowerCase().includes(q) ||
        v.category.toLowerCase().includes(q) ||
        (v.plateNumbers || []).some((p) => p.toLowerCase().includes(q));

      if (!vehicleMatchesSearch && vEntries.length === 0) continue;

      const plates = Array.from(
        new Set((v.plateNumbers || []).map((p) => p.trim().toUpperCase()).filter(Boolean))
      );
      if (plates.length > 0) {
        for (const plate of plates) {
          if (
            selectedPlate !== "all" &&
            plate.toUpperCase() !== selectedPlate.toUpperCase()
          ) {
            continue;
          }
          const plateEntries = vEntries.filter(
            (e) => (e.policeNumber || "").toUpperCase() === plate.toUpperCase()
          );
          if (q && !plate.toLowerCase().includes(q) && !v.name.toLowerCase().includes(q) && plateEntries.length === 0) {
            continue;
          }
          timelineRows.push({
            rowKey: `${v.id}::${plate}`,
            vehicle: v,
            plateLabel: plate,
            entries: plateEntries,
          });
        }

        // Also show unassigned-plate entries (e.g. pending bookings before plate assignment)
        const assignedUpper = new Set(plates.map((p) => p.toUpperCase()));
        const unassignedEntries = vEntries.filter(
          (e) => !e.policeNumber || !assignedUpper.has(e.policeNumber.toUpperCase())
        );
        if (unassignedEntries.length > 0) {
          timelineRows.push({
            rowKey: `${v.id}::unassigned`,
            vehicle: v,
            plateLabel: "Belum Pilih Plat",
            entries: unassignedEntries,
          });
        }
      } else {
        timelineRows.push({
          rowKey: v.id,
          vehicle: v,
          entries: vEntries,
        });
      }
    }

    if (selectedVehicleId === "all") {
      const unmatched = filteredEntries.filter((e) => !matchedIds.has(e.id));
      if (unmatched.length > 0) {
        timelineRows.push({
          rowKey: "__other__",
          vehicle: {
            id: "__other__",
            name: "Kendaraan Lainnya (Input Manual)",
            category: "Manual",
            stock: 1,
            plateNumbers: [],
          },
          entries: unmatched,
        });
      }
    }

    return onlyBooked
      ? timelineRows.filter((row) =>
          row.entries.some((e) => e.endDate >= windowStart && e.startDate <= windowEnd)
        )
      : timelineRows;
  }, [initialVehicles, filteredEntries, search, selectedVehicleId, selectedPlate, onlyBooked, windowStart, windowEnd]);

  const summary = useMemo(() => {
    const pickupToday = entries.filter(
      (e) =>
        e.startDate === todayDate &&
        (e.status === "to_deliver" || e.status === "with_driver" || e.status === "pending")
    ).length;
    const returnToday = entries.filter(
      (e) => e.endDate === todayDate && e.status !== "returned"
    ).length;
    const overdueCount = entries.filter((e) => e.status === "overdue").length;
    return { pickupToday, returnToday, overdueCount };
  }, [entries, todayDate]);

  const openReturnConfirm = (entry: ScheduleEntry) => {
    const calc = calculateLateFee(entry.endDate, entry.endTime, entry.dailyRate || 0);
    setLateFeeInput(calc.isOverdue ? calc.suggestedFee : 0);
    setLateBreakdown(calc.isOverdue ? calc.breakdownText : "");
    setConfirmReturnEntry(entry);
  };

  const handleMarkReturned = async (entry: ScheduleEntry) => {
    if (!entry.contractId) return;
    setBusyId(entry.id);
    try {
      const res = await fetch(
        `/api/admin/notifications?contractId=${encodeURIComponent(entry.contractId)}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            returned: true,
            lateFee: lateFeeInput > 0 ? lateFeeInput : 0,
            lateNote: lateBreakdown,
          }),
        }
      );
      if (!res.ok) {
        showToast("Gagal menandai kendaraan sudah kembali", "error");
        return;
      }
      setEntries((prev) =>
        prev.map((item) =>
          item.id === entry.id ? { ...item, status: "returned" } : item
        )
      );
      setSelectedEntry((prev) =>
        prev && prev.id === entry.id ? { ...prev, status: "returned" } : prev
      );
      setConfirmReturnEntry(null);
      window.dispatchEvent(new Event("desaka:notifications-updated"));
      showToast(
        lateFeeInput > 0
          ? `Unit kembali & denda ${formatRupiah(lateFeeInput)} ditambahkan ke Invoice & Agreement.`
          : "Kendaraan ditandai sudah kembali.",
        "success"
      );
    } catch {
      showToast("Terjadi kesalahan saat menyimpan status", "error");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-[20px] font-bold text-slate-800">
            {mode === "agreement" ? "Jadwal Agreement Kendaraan" : "Jadwal Booking Kendaraan"}
          </h1>
          <p className="text-[13px] text-slate-500 mt-0.5">
            Pantau tanggal mulai dan selesai sewa tiap mobil dalam satu tampilan kalender yang rapi.
          </p>
        </div>
        <Link
          href={mode === "agreement" ? "/admin/agreement?tab=history" : "/admin/bookings"}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-slate-200 bg-white text-[13px] font-medium text-slate-700 hover:bg-slate-50 transition-colors"
        >
          {mode === "agreement" ? "Lihat Agreement List" : "Lihat List Booking"}
        </Link>
      </div>

      {/* Ringkasan Hari Ini */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <button
          type="button"
          onClick={() =>
            setStatusFilter((prev) => (prev === "to_deliver" ? "all" : "to_deliver"))
          }
          className={`bg-white border rounded-xl p-4 flex items-center gap-3 text-left transition-colors cursor-pointer ${
            statusFilter === "to_deliver"
              ? "border-orange-400 ring-2 ring-orange-500/20"
              : "border-slate-200 hover:border-slate-300"
          }`}
        >
          <div className="w-10 h-10 rounded-lg bg-orange-50 text-orange-600 flex items-center justify-center shrink-0">
            <CalendarDays size={20} />
          </div>
          <div>
            <p className="text-[12px] text-slate-500">Jadwal Antar Hari Ini</p>
            <p className="text-[20px] font-bold text-slate-800">{summary.pickupToday} unit</p>
          </div>
        </button>

        <button
          type="button"
          onClick={() =>
            setStatusFilter((prev) => (prev === "to_pickup" ? "all" : "to_pickup"))
          }
          className={`bg-white border rounded-xl p-4 flex items-center gap-3 text-left transition-colors cursor-pointer ${
            statusFilter === "to_pickup"
              ? "border-teal-400 ring-2 ring-teal-500/20"
              : "border-slate-200 hover:border-slate-300"
          }`}
        >
          <div className="w-10 h-10 rounded-lg bg-teal-50 text-teal-600 flex items-center justify-center shrink-0">
            <Clock size={20} />
          </div>
          <div>
            <p className="text-[12px] text-slate-500">Jadwal Kembali Hari Ini</p>
            <p className="text-[20px] font-bold text-slate-800">{summary.returnToday} unit</p>
          </div>
        </button>

        <button
          type="button"
          onClick={() =>
            setStatusFilter((prev) => (prev === "overdue" ? "all" : "overdue"))
          }
          className={`bg-white border rounded-xl p-4 flex items-center gap-3 text-left transition-colors cursor-pointer ${
            statusFilter === "overdue"
              ? "border-red-400 ring-2 ring-red-500/20"
              : "border-slate-200 hover:border-slate-300"
          }`}
        >
          <div className="w-10 h-10 rounded-lg bg-red-50 text-red-600 flex items-center justify-center shrink-0">
            <AlertTriangle size={20} />
          </div>
          <div>
            <p className="text-[12px] text-slate-500">Terlambat Kembali</p>
            <p className="text-[20px] font-bold text-red-600">{summary.overdueCount} unit</p>
          </div>
        </button>
      </div>

      {/* Toolbar Navigasi & Filter */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Date navigation */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setWindowStart(addDays(windowStart, -7))}
              className="p-2 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-600"
              aria-label="Minggu sebelumnya"
            >
              <ChevronLeft size={16} />
            </button>
            <button
              type="button"
              onClick={() => setWindowStart(todayDate)}
              className="px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-[12px] font-semibold text-slate-700"
            >
              Hari Ini
            </button>
            <button
              type="button"
              onClick={() => setWindowStart(addDays(windowStart, 7))}
              className="p-2 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-600"
              aria-label="Minggu berikutnya"
            >
              <ChevronRight size={16} />
            </button>
            <div className="w-40">
              <DatePickerField
                value={windowStart}
                onChange={(val) => {
                  if (val) setWindowStart(val);
                }}
                allowPast
                placeholder="Pilih tanggal"
              />
            </div>
            <span className="ml-1 text-[13px] font-semibold text-slate-800">
              {formatFullIndoDate(windowStart)} – {formatFullIndoDate(windowEnd)}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Filter Kendaraan */}
            <select
              value={selectedVehicleId}
              onChange={(e) => {
                setSelectedVehicleId(e.target.value);
                setSelectedPlate("all");
              }}
              className="px-3 py-1.5 text-[13px] border border-slate-200 rounded-lg bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500"
            >
              <option value="all">Semua Kendaraan</option>
              {initialVehicles.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.name}
                </option>
              ))}
            </select>

            {/* Filter Plat Nomor */}
            <select
              value={selectedPlate}
              onChange={(e) => setSelectedPlate(e.target.value)}
              className="px-3 py-1.5 text-[13px] font-mono border border-slate-200 rounded-lg bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500"
            >
              <option value="all">Semua Plat</option>
              {plateFilterOptions.map((plate) => (
                <option key={plate} value={plate}>
                  {plate}
                </option>
              ))}
            </select>

            {/* Search */}
            <div className="relative">
              <Search
                size={15}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari mobil / plat / customer..."
                className="pl-8 pr-3 py-1.5 text-[13px] border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500 w-52"
              />
            </div>

            {/* Range toggle */}
            <div className="inline-flex rounded-lg border border-slate-200 p-0.5 bg-slate-50">
              <button
                type="button"
                onClick={() => setRangeDays(7)}
                className={`px-2.5 py-1 rounded-md text-[12px] font-medium transition-colors ${
                  rangeDays === 7
                    ? "bg-white text-slate-800 shadow-sm"
                    : "text-slate-500 hover:text-slate-700"
                }`}
              >
                7 Hari
              </button>
              <button
                type="button"
                onClick={() => setRangeDays(14)}
                className={`px-2.5 py-1 rounded-md text-[12px] font-medium transition-colors ${
                  rangeDays === 14
                    ? "bg-white text-slate-800 shadow-sm"
                    : "text-slate-500 hover:text-slate-700"
                }`}
              >
                14 Hari
              </button>
              <button
                type="button"
                onClick={() => setRangeDays(30)}
                className={`px-2.5 py-1 rounded-md text-[12px] font-medium transition-colors ${
                  rangeDays === 30
                    ? "bg-white text-slate-800 shadow-sm"
                    : "text-slate-500 hover:text-slate-700"
                }`}
              >
                30 Hari
              </button>
            </div>
          </div>
        </div>

        {/* Status Filter & Legend */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setOnlyBooked((v) => !v)}
              className={`px-3 py-1 rounded-full text-[12px] font-semibold border transition-colors cursor-pointer ${
                onlyBooked
                  ? "bg-slate-900 text-white border-slate-900"
                  : "bg-white text-slate-600 border-slate-300 hover:bg-slate-50"
              }`}
            >
              {onlyBooked ? "✓ Hanya Ada Jadwal" : "Tampilkan Semua Unit"}
            </button>
            {(
              [
                { value: "all", label: "Semua" },
                { value: "to_deliver", label: "Harus Dikirim" },
                { value: "to_pickup", label: "Harus Diambil" },
                { value: "with_driver", label: "Dengan Driver" },
                { value: "active", label: "Sudah Dikirim" },
                { value: "pending", label: "Menunggu ACC" },
                { value: "overdue", label: "Terlambat" },
                { value: "returned", label: "Sudah Kembali" },
              ] as { value: StatusFilter; label: string }[]
            ).map((tab) => (
              <button
                key={tab.value}
                type="button"
                onClick={() => setStatusFilter(tab.value)}
                className={`px-3 py-1 rounded-full text-[12px] font-medium transition-colors ${
                  statusFilter === tab.value
                    ? "bg-[#EA580C] text-white"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Legend */}
          <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-600">
            {(
              [
                "to_deliver",
                "to_pickup",
                "with_driver",
                "active",
                "pending",
                "overdue",
                "returned",
              ] as ScheduleEntry["status"][]
            ).map(
              (key) => (
                <span key={key} className="inline-flex items-center gap-1.5">
                  <span className={`w-2.5 h-2.5 rounded-full ${STATUS_META[key].dotClass}`} />
                  {STATUS_META[key].label}
                </span>
              )
            )}
          </div>
        </div>
      </div>

      {/* Kalender Timeline Per Kendaraan */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <div
            style={{
              minWidth:
                rangeDays === 30 ? "1380px" : rangeDays === 7 ? "580px" : "920px",
            }}
          >
            {/* Header Tanggal */}
            <div className="flex border-b border-slate-200 bg-slate-50">
              <div className="w-40 sm:w-60 shrink-0 px-3 sm:px-4 py-3 border-r border-slate-200 sticky left-0 z-20 bg-slate-50 flex items-center gap-2">
                <Car size={16} className="text-slate-500" />
                <span className="text-[12px] font-bold text-slate-700 uppercase tracking-wider">
                  Armada Kendaraan
                </span>
              </div>
              <div
                className="flex-1 grid"
                style={{ gridTemplateColumns: `repeat(${rangeDays}, minmax(0, 1fr))` }}
              >
                {days.map((day) => {
                  const { dayName, dayNum, month } = formatShortDate(day);
                  const isToday = day === todayDate;
                  return (
                    <button
                      key={day}
                      type="button"
                      onClick={() => setWindowStart(day)}
                      title={`Mulai jadwal dari ${formatFullIndoDate(day)}`}
                      className={`py-2 px-1 text-center border-r border-slate-200/70 last:border-r-0 transition-colors cursor-pointer ${
                        isToday ? "bg-orange-50 hover:bg-orange-100/80" : "hover:bg-orange-50/70"
                      }`}
                    >
                      <div
                        className={`text-[10px] font-medium uppercase ${
                          isToday ? "text-[#EA580C]" : "text-slate-400"
                        }`}
                      >
                        {dayName}
                      </div>
                      <div
                        className={`text-[13px] font-bold mt-0.5 ${
                          isToday ? "text-[#EA580C]" : "text-slate-700"
                        }`}
                      >
                        {dayNum}
                      </div>
                      <div className="text-[10px] text-slate-400">{month}</div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Baris Kendaraan */}
            {rows.length === 0 ? (
              <div className="p-10 text-center text-[13px] text-slate-500">
                Tidak ada kendaraan atau jadwal yang cocok dengan filter.
              </div>
            ) : (
              rows.map(({ rowKey, vehicle, plateLabel, entries: vEntries }, rowIdx) => {
                const visibleEntries = vEntries.filter(
                  (e) => e.endDate >= windowStart && e.startDate <= windowEnd
                );
                const lanes = packLanes(visibleEntries);
                const laneCount = Math.max(1, lanes.length);
                const rowHeight = laneCount * 36 + 16;

                return (
                  <div
                    key={`${rowKey}::${rowIdx}`}
                    className="flex border-b border-slate-200 last:border-b-0 hover:bg-slate-50/40"
                  >
                    {/* Nama Mobil + Plat (Sticky Left) */}
                    <div className="w-40 sm:w-60 shrink-0 px-3 sm:px-4 py-3 border-r border-slate-200 sticky left-0 z-10 bg-white flex flex-col justify-center">
                      <p className="text-[13px] font-semibold text-slate-800 truncate">
                        {vehicle.name}
                      </p>
                      <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                        {plateLabel ? (
                          <span
                            className={`text-[11px] font-mono font-semibold px-1.5 py-0.5 rounded border ${
                              plateLabel === "Belum Pilih Plat"
                                ? "bg-amber-50 text-amber-700 border-amber-200"
                                : "bg-orange-50 text-orange-700 border-orange-200"
                            }`}
                          >
                            {plateLabel}
                          </span>
                        ) : (
                          <>
                            <span className="text-[11px] text-slate-400">{vehicle.category}</span>
                            <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-slate-100 text-slate-600">
                              {vehicle.stock} unit
                            </span>
                          </>
                        )}
                      </div>
                    </div>

                    {/* Grid Hari + Bar Jadwal */}
                    <div className="flex-1 relative" style={{ minHeight: `${rowHeight}px` }}>
                      {/* Background day cells */}
                      <div
                        className="absolute inset-0 grid pointer-events-none"
                        style={{ gridTemplateColumns: `repeat(${rangeDays}, minmax(0, 1fr))` }}
                      >
                        {days.map((day) => (
                          <div
                            key={day}
                            className={`border-r border-slate-100 last:border-r-0 ${
                              day === todayDate ? "bg-orange-50/45" : ""
                            }`}
                          />
                        ))}
                      </div>

                      {/* Lanes */}
                      <div className="relative py-2 space-y-1.5">
                        {lanes.length === 0 ? (
                          <div className="h-7 flex items-center px-3 text-[11px] text-slate-300 select-none">
                            Tersedia pada rentang tanggal ini
                          </div>
                        ) : (
                          lanes.map((lane, laneIdx) => (
                            <div key={laneIdx} className="relative h-7">
                              {lane.map((entry) => {
                                const clippedStart =
                                  entry.startDate < windowStart ? windowStart : entry.startDate;
                                const clippedEnd =
                                  entry.endDate > windowEnd ? windowEnd : entry.endDate;
                                const startIdx = Math.max(0, diffDays(windowStart, clippedStart));
                                const endIdx = Math.min(
                                  rangeDays - 1,
                                  diffDays(windowStart, clippedEnd)
                                );
                                const span = Math.max(1, endIdx - startIdx + 1);
                                const leftPct = (startIdx / rangeDays) * 100;
                                const widthPct = (span / rangeDays) * 100;
                                const meta = STATUS_META[entry.status];
                                const showKirimTag =
                                  entry.status === "to_deliver" &&
                                  entry.startDate >= windowStart &&
                                  entry.startDate <= windowEnd;

                                return (
                                  <button
                                    key={entry.id}
                                    type="button"
                                    onClick={() => setSelectedEntry(entry)}
                                    title={`${entry.customerName} (${entry.startDate} ${entry.startTime} → ${entry.endDate} ${entry.endTime})`}
                                    style={{
                                      left: `calc(${leftPct}% + 2px)`,
                                      width: `calc(${widthPct}% - 4px)`,
                                    }}
                                    className={`absolute top-0 h-7 rounded-md border px-2 text-left text-[11px] font-semibold truncate transition-colors cursor-pointer flex items-center gap-1.5 ${meta.barClass}`}
                                  >
                                    <span
                                      className={`w-1.5 h-1.5 rounded-full shrink-0 ${meta.dotClass}`}
                                    />
                                    {showKirimTag && (
                                      <span className="px-1 py-0.5 rounded bg-orange-600 text-white text-[9px] font-extrabold uppercase leading-none shrink-0">
                                        Kirim
                                      </span>
                                    )}
                                    {entry.status === "to_pickup" && (
                                      <span className="px-1 py-0.5 rounded bg-teal-600 text-white text-[9px] font-extrabold uppercase leading-none shrink-0">
                                        Ambil {entry.endTime}
                                      </span>
                                    )}
                                    {entry.status === "with_driver" && (
                                      <span className="px-1 py-0.5 rounded bg-purple-600 text-white text-[9px] font-extrabold uppercase leading-none shrink-0">
                                        Driver
                                      </span>
                                    )}
                                    <span className="truncate">
                                      {entry.customerName}
                                      {span >= 2 ? ` · ${entry.startTime}–${entry.endTime}` : ""}
                                    </span>
                                  </button>
                                );
                              })}
                            </div>
                          ))
                        )}
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>

      {/* Modal Detail Jadwal */}
      {selectedEntry && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-[1px] flex items-center justify-center p-4"
          onClick={() => setSelectedEntry(null)}
        >
          <div
            className="bg-white rounded-2xl border border-slate-200 shadow-xl w-full max-w-md overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <div>
                <span
                  className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${
                    STATUS_META[selectedEntry.status].badgeClass
                  }`}
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${STATUS_META[selectedEntry.status].dotClass}`}
                  />
                  {STATUS_META[selectedEntry.status].label}
                </span>
                <h3 className="text-[16px] font-bold text-slate-800 mt-1.5">
                  {selectedEntry.vehicleName}
                </h3>
                {selectedEntry.policeNumber && (
                  <p className="text-[12px] text-slate-500">Plat: {selectedEntry.policeNumber}</p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setSelectedEntry(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <X size={18} />
              </button>
            </div>

            <div className="p-5 space-y-3.5 text-[13px]">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-[11px] text-slate-400 uppercase font-semibold">Penyewa</p>
                  <p className="font-semibold text-slate-800">{selectedEntry.customerName}</p>
                  {selectedEntry.invoiceNumber && (
                    <p className="text-[12px] text-slate-500 font-mono">
                      {selectedEntry.invoiceNumber}
                    </p>
                  )}
                </div>
                {selectedEntry.customerPhone && (
                  <a
                    href={`https://wa.me/${formatWhatsAppNumber(selectedEntry.customerPhone)}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-100 text-[12px] font-semibold"
                  >
                    <MessageCircle size={14} />
                    WhatsApp
                  </a>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3 bg-slate-50 p-3 rounded-xl border border-slate-100">
                <div>
                  <p className="text-[11px] text-slate-400 font-medium">Mulai / Pengantaran</p>
                  <p className="font-semibold text-slate-800 mt-0.5">
                    {formatFullIndoDate(selectedEntry.startDate)}
                  </p>
                  <p className="text-[12px] text-slate-500">Jam {selectedEntry.startTime}</p>
                </div>
                <div>
                  <p className="text-[11px] text-slate-400 font-medium">Selesai / Kembali</p>
                  <p className="font-semibold text-slate-800 mt-0.5">
                    {formatFullIndoDate(selectedEntry.endDate)}
                  </p>
                  <p className="text-[12px] text-slate-500">Jam {selectedEntry.endTime}</p>
                </div>
              </div>

              {(selectedEntry.deliveryLocation || selectedEntry.mapsUrl) && (
                <div className="flex items-start gap-2 text-[12px] text-slate-600">
                  <MapPin size={15} className="text-slate-400 shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    {selectedEntry.deliveryLocation && <p>{selectedEntry.deliveryLocation}</p>}
                    {selectedEntry.mapsUrl && (
                      <a
                        href={selectedEntry.mapsUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-[#EA580C] font-medium hover:underline"
                      >
                        Buka Google Maps <ExternalLink size={12} />
                      </a>
                    )}
                  </div>
                </div>
              )}
            </div>

            <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-100 flex flex-wrap items-center justify-end gap-2">
              {selectedEntry.source === "contract" &&
                selectedEntry.contractId &&
                selectedEntry.status !== "returned" && (
                  <button
                    type="button"
                    disabled={busyId === selectedEntry.id}
                    onClick={() => openReturnConfirm(selectedEntry)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-600 text-white text-[12px] font-semibold hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
                  >
                    <CheckCircle2 size={14} />
                    Tandai Sudah Kembali
                  </button>
                )}

              {selectedEntry.source === "contract" && selectedEntry.contractId ? (
                <Link
                  href={`/admin/agreement?edit=${encodeURIComponent(selectedEntry.contractId)}`}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 bg-white text-slate-700 text-[12px] font-semibold hover:bg-slate-100"
                >
                  Buka Agreement
                </Link>
              ) : (
                <Link
                  href={mode === "agreement" ? "/admin/agreement?tab=pending" : "/admin/bookings"}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#EA580C] text-white text-[12px] font-semibold hover:bg-[#c2410c]"
                >
                  {mode === "agreement" ? "Proses di Agreement" : "Kelola di List Booking"}
                </Link>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Modal Validasi Konfirmasi Pengembalian */}
      {confirmReturnEntry && (
        <div
          className="fixed inset-0 z-[60] bg-slate-900/50 backdrop-blur-[1px] flex items-center justify-center p-4"
          onClick={() => setConfirmReturnEntry(null)}
        >
          <div
            className="bg-white rounded-2xl border border-slate-200 shadow-xl w-full max-w-sm p-5 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start gap-3">
              <span className="w-10 h-10 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                <CheckCircle2 size={20} />
              </span>
              <div>
                <h4 className="text-[15px] font-bold text-slate-800">
                  Konfirmasi Pengembalian Unit
                </h4>
                <p className="text-[12.5px] text-slate-500 mt-1">
                  Pastikan unit <strong>{confirmReturnEntry.vehicleName}</strong>
                  {confirmReturnEntry.policeNumber
                    ? ` (${confirmReturnEntry.policeNumber})`
                    : ""}{" "}
                  atas nama <strong>{confirmReturnEntry.customerName}</strong> benar-benar sudah diterima kembali.
                </p>
              </div>
            </div>

            {lateBreakdown && (
              <div className="rounded-xl bg-rose-50 border border-rose-200 p-3.5 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[12px] font-bold text-rose-700">
                    Biaya Keterlambatan (Otomatis)
                  </span>
                  <span className="text-[11px] font-medium text-rose-600">
                    10%/jam (&gt;6 jam = 1 hari)
                  </span>
                </div>
                <p className="text-[11.5px] text-rose-700">{lateBreakdown}</p>
                <div>
                  <label className="block text-[11.5px] font-semibold text-slate-700 mb-1">
                    Nominal Denda Masuk ke Invoice &amp; Agreement (Rp)
                  </label>
                  <CurrencyInput
                    value={lateFeeInput}
                    onChange={(val) => setLateFeeInput(val)}
                    placeholder="0"
                    className="border-rose-300 font-semibold"
                  />
                  <p className="text-[11px] text-slate-500 mt-1">
                    Isi 0 jika ada toleransi / tidak dikenakan denda.
                  </p>
                </div>
              </div>
            )}
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setConfirmReturnEntry(null)}
                className="px-3.5 py-2 rounded-lg border border-slate-200 text-slate-600 text-[12.5px] font-semibold hover:bg-slate-50 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={busyId === confirmReturnEntry.id}
                onClick={() => handleMarkReturned(confirmReturnEntry)}
                className="px-3.5 py-2 rounded-lg bg-emerald-600 text-white text-[12.5px] font-semibold hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
              >
                {busyId === confirmReturnEntry.id ? "Menyimpan..." : "Ya, Sudah Kembali"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
