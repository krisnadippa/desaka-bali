"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import { Car, Download, Layers, MapPin } from "lucide-react";
import Button from "@/components/admin/Button";
import { StatusBadge } from "@/components/admin/Badge";
import { formatRupiah, getInvoiceCollectedRevenue } from "@/lib/admin-data";
import { extractPlateFromDescription } from "@/lib/vehicle-meta";

type ReportType = "all" | "vehicle" | "travel";

interface FleetVehicle {
  id: string;
  name: string;
  type?: string;
  plateNumbers?: string[];
}

const MONTH_LABELS = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];

function isPaidStatus(status: string): boolean {
  return ["PAID", "Paid", "Lunas"].includes(status);
}

function countsAsRevenue(inv: any): boolean {
  return getInvoiceCollectedRevenue(inv) > 0;
}

export default function ReportsClient({
  initialInvoices,
  vehicles = [],
  plateByInvoiceMap = {},
}: {
  initialInvoices: any[];
  vehicles?: FleetVehicle[];
  plateByInvoiceMap?: Record<string, string>;
}) {
  const searchParams = useSearchParams();
  const typeParam = searchParams.get("type");
  const reportType: ReportType =
    typeParam === "vehicle" ? "vehicle" : typeParam === "travel" ? "travel" : "all";

  const [dateFrom, setDateFrom] = useState(() => {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, "0");
    return `${y}-${m}-01`;
  });
  const [dateTo, setDateTo] = useState(() => {
    const now = new Date();
    const y = now.getFullYear();
    const m = now.getMonth();
    const lastDay = new Date(y, m + 1, 0).getDate();
    const mm = String(m + 1).padStart(2, "0");
    return `${y}-${mm}-${String(lastDay).padStart(2, "0")}`;
  });
  const [statusFilter, setStatusFilter] = useState("All");
  const [selectedVehicle, setSelectedVehicle] = useState("all");
  const [selectedPlate, setSelectedPlate] = useState("all");

  const isBackupUnitItem = (item: any) =>
    (item?.description || "").toLowerCase().includes("unit cadangan");

  const getItemPlate = (inv: any, item: any): string => {
    const fromDesc = extractPlateFromDescription(item?.description);
    if (fromDesc) return fromDesc.toUpperCase();
    const fromContract =
      plateByInvoiceMap[inv.id] || plateByInvoiceMap[inv.invoiceNumber] || "";
    return fromContract.trim().toUpperCase();
  };

  // Daftar opsi plat sesuai kendaraan terpilih
  const plateOptions = useMemo(() => {
    const set = new Set<string>();
    const targetVehicles =
      selectedVehicle === "all"
        ? vehicles
        : vehicles.filter((v) => v.name.toLowerCase() === selectedVehicle.toLowerCase());
    for (const v of targetVehicles) {
      for (const p of v.plateNumbers || []) {
        if (p) set.add(p.toUpperCase());
      }
    }
    for (const inv of initialInvoices) {
      for (const item of inv.items ?? []) {
        if (item.type !== "Kendaraan") continue;
        if (selectedVehicle === "__backup__") {
          if (!isBackupUnitItem(item)) continue;
        } else if (selectedVehicle !== "all") {
          if (
            isBackupUnitItem(item) ||
            (item.name || "").trim().toLowerCase() !== selectedVehicle.toLowerCase()
          ) {
            continue;
          }
        }
        const p = getItemPlate(inv, item);
        if (p) set.add(p);
      }
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [vehicles, initialInvoices, selectedVehicle, plateByInvoiceMap]);

  // Gabungkan daftar nama kendaraan dari armada + item invoice bertipe "Kendaraan"
  const vehicleOptions = useMemo(() => {
    const map = new Map<string, string>();
    for (const v of vehicles) {
      if (v.name?.trim()) {
        map.set(v.name.trim().toLowerCase(), v.name.trim());
      }
    }
    for (const inv of initialInvoices) {
      for (const item of inv.items ?? []) {
        if (item.type === "Kendaraan" && item.name?.trim()) {
          const key = item.name.trim().toLowerCase();
          if (!map.has(key)) {
            map.set(key, item.name.trim());
          }
        }
      }
    }
    return Array.from(map.values()).sort((a, b) => a.localeCompare(b));
  }, [vehicles, initialInvoices]);

  // Hitung baris laporan sesuai kategori (Semua / Kendaraan / Travel) & filter
  const reportRows = useMemo(() => {
    return initialInvoices
      .map((inv) => {
        const invDate = new Date(inv.invoiceDate).toISOString().split("T")[0];
        const matchDate = invDate >= dateFrom && invDate <= dateTo;
        const matchStatus =
          statusFilter === "All" ||
          inv.status.toLowerCase() === statusFilter.toLowerCase() ||
          (statusFilter === "Paid" && isPaidStatus(inv.status));

        if (!matchDate || !matchStatus) return null;

        const items: any[] = inv.items ?? [];

        if (reportType === "all") {
          const collected = getInvoiceCollectedRevenue(inv);
          const revenue = countsAsRevenue(inv) ? collected : Number(inv.grandTotal) || 0;
          const expense = Number(inv.totalExpense) || 0;
          return {
            inv,
            invDate,
            matchedItems: items,
            revenue,
            expense,
            profit: revenue - expense,
          };
        }

        const matchedItems = items.filter((item) => {
          if (reportType === "vehicle") {
            if (item.type !== "Kendaraan") return false;
            if (selectedVehicle === "__backup__") {
              if (!isBackupUnitItem(item)) return false;
            } else if (selectedVehicle !== "all") {
              if (
                isBackupUnitItem(item) ||
                (item.name || "").trim().toLowerCase() !== selectedVehicle.toLowerCase()
              ) {
                return false;
              }
            }
            if (selectedPlate !== "all") {
              if (getItemPlate(inv, item) !== selectedPlate.toUpperCase()) {
                return false;
              }
            }
            return true;
          }
          // reportType === "travel"
          return item.type !== "Kendaraan" && item.type !== "Ongkir";
        });

        if (matchedItems.length === 0) return null;

        const isPureMatch = matchedItems.length === items.length;
        const collected = getInvoiceCollectedRevenue(inv);
        const itemSum = matchedItems.reduce(
          (sum, it) => sum + (Number(it.subtotal) || Number(it.price) * Number(it.quantity) || 0),
          0
        );
        const revenue = isPaidStatus(inv.status)
          ? isPureMatch
            ? Number(inv.grandTotal) || 0
            : itemSum
          : collected > 0
            ? isPureMatch
              ? collected
              : Math.min(collected, itemSum)
            : isPureMatch
              ? Number(inv.grandTotal) || 0
              : itemSum;
        const expense = isPureMatch ? Number(inv.totalExpense) || 0 : 0;
        const profit = revenue - expense;

        return {
          inv,
          invDate,
          matchedItems,
          revenue,
          expense,
          profit,
        };
      })
      .filter((r): r is NonNullable<typeof r> => r !== null);
  }, [initialInvoices, dateFrom, dateTo, statusFilter, reportType, selectedVehicle, selectedPlate, plateByInvoiceMap]);

  const paidRows = useMemo(
    () => reportRows.filter((r) => countsAsRevenue(r.inv)),
    [reportRows]
  );

  const totalRevenue = paidRows.reduce((s, r) => s + r.revenue, 0);
  const totalExpense = paidRows.reduce((s, r) => s + r.expense, 0);
  const netProfit = totalRevenue - totalExpense;
  const profitMargin = totalRevenue > 0 ? Math.round((netProfit / totalRevenue) * 100) : 0;

  // Grafik bulanan dari data invoice nyata (berdasarkan kategori reportType & kendaraan terpilih)
  const monthlyChartData = useMemo(() => {
    const targetYear = dateTo ? Number(dateTo.slice(0, 4)) : new Date().getFullYear();
    const buckets = MONTH_LABELS.map((month) => ({ month, revenue: 0, expense: 0 }));

    for (const inv of initialInvoices) {
      if (!countsAsRevenue(inv)) continue;
      const d = new Date(inv.invoiceDate);
      if (Number.isNaN(d.getTime()) || d.getFullYear() !== targetYear) continue;

      const items: any[] = inv.items ?? [];
      const collected = getInvoiceCollectedRevenue(inv);
      let rev = 0;
      let exp = 0;

      if (reportType === "all") {
        rev = collected;
        exp = Number(inv.totalExpense) || 0;
      } else {
        const matched = items.filter((item) => {
          if (reportType === "vehicle") {
            if (item.type !== "Kendaraan") return false;
            if (selectedVehicle === "__backup__") {
              if (!isBackupUnitItem(item)) return false;
            } else if (selectedVehicle !== "all") {
              if (
                isBackupUnitItem(item) ||
                (item.name || "").trim().toLowerCase() !== selectedVehicle.toLowerCase()
              ) {
                return false;
              }
            }
            if (selectedPlate !== "all") {
              if (getItemPlate(inv, item) !== selectedPlate.toUpperCase()) {
                return false;
              }
            }
            return true;
          }
          return item.type !== "Kendaraan" && item.type !== "Ongkir";
        });
        if (matched.length === 0) continue;
        const isPure = matched.length === items.length;
        const itemSum = matched.reduce(
          (s, it) => s + (Number(it.subtotal) || Number(it.price) * Number(it.quantity) || 0),
          0
        );
        rev = isPaidStatus(inv.status)
          ? isPure
            ? Number(inv.grandTotal) || 0
            : itemSum
          : isPure
            ? collected
            : Math.min(collected, itemSum);
        exp = isPure ? Number(inv.totalExpense) || 0 : 0;
      }

      const idx = d.getMonth();
      buckets[idx].revenue += rev;
      buckets[idx].expense += exp;
    }

    return buckets;
  }, [initialInvoices, dateTo, reportType, selectedVehicle, selectedPlate, plateByInvoiceMap]);

  const activeChartData = monthlyChartData.filter((d) => d.revenue > 0);
  const maxRev = activeChartData.length > 0 ? Math.max(...activeChartData.map((d) => d.revenue)) : 0;

  const pageTitle =
    reportType === "vehicle"
      ? selectedVehicle === "all"
        ? "Report Kendaraan"
        : selectedVehicle === "__backup__"
          ? "Report Kendaraan Lain / Cadangan"
          : `Report Kendaraan — ${selectedVehicle}`
      : reportType === "travel"
        ? "Report Travel"
        : "Report Semua";

  const pageSubtitle =
    reportType === "vehicle"
      ? "Laporan pemasukan sewa kendaraan (keseluruhan maupun per unit armada)"
      : reportType === "travel"
        ? "Laporan keuangan paket tour & akomodasi travel"
        : "Laporan keuangan dan performa seluruh bisnis Desaka";

  const handleExportPDF = () => {
    window.print();
  };

  return (
    <div className="space-y-6 pb-12">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 no-print">
        <div>
          <h1 className="text-[20px] font-bold text-slate-800">{pageTitle}</h1>
          <p className="text-[13px] text-slate-500 mt-0.5">{pageSubtitle}</p>
        </div>
        <Button icon={<Download size={15} />} variant="outline" onClick={handleExportPDF}>
          Export Report (PDF)
        </Button>
      </div>

      {/* Tab Navigasi Cepat Report */}
      <div className="flex flex-wrap items-center gap-2 no-print">
        <Link
          href="/admin/reports"
          className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-[13px] font-semibold border transition-colors ${
            reportType === "all"
              ? "bg-[#EA580C] text-white border-[#EA580C]"
              : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
          }`}
        >
          <Layers size={15} />
          Report Semua
        </Link>
        <Link
          href="/admin/reports?type=vehicle"
          className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-[13px] font-semibold border transition-colors ${
            reportType === "vehicle"
              ? "bg-[#EA580C] text-white border-[#EA580C]"
              : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
          }`}
        >
          <Car size={15} />
          Report Kendaraan
        </Link>
        <Link
          href="/admin/reports?type=travel"
          className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-[13px] font-semibold border transition-colors ${
            reportType === "travel"
              ? "bg-[#EA580C] text-white border-[#EA580C]"
              : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
          }`}
        >
          <MapPin size={15} />
          Report Travel
        </Link>
      </div>

      {/* Header for PDF only */}
      <div className="hidden print:block mb-8">
        <div className="flex justify-between items-start border-b-2 border-slate-800 pb-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Desaka BALI</h1>
            <p className="text-sm text-slate-600">{pageTitle}</p>
          </div>
          <div className="text-right">
            <p className="text-xs text-slate-500">Periode:</p>
            <p className="text-sm font-semibold">
              {dateFrom} s/d {dateTo}
            </p>
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 no-print">
        <div className="flex flex-wrap items-end gap-4">
          <div>
            <label className="block text-[12.5px] font-medium text-slate-600 mb-1.5">
              Dari Tanggal
            </label>
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              className="px-3 py-2 text-[13px] border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-400"
            />
          </div>
          <div>
            <label className="block text-[12.5px] font-medium text-slate-600 mb-1.5">
              Sampai Tanggal
            </label>
            <input
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              className="px-3 py-2 text-[13px] border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-400"
            />
          </div>
          <div>
            <label className="block text-[12.5px] font-medium text-slate-600 mb-1.5">
              Status Invoice
            </label>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-3 py-2 text-[13px] border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-400"
            >
              {["All", "Paid", "Pending", "Draft", "Cancelled"].map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </div>

          {reportType === "vehicle" && (
            <>
              <div className="min-w-[200px]">
                <label className="block text-[12.5px] font-medium text-slate-600 mb-1.5">
                  Pilih Kendaraan
                </label>
                <select
                  value={selectedVehicle}
                  onChange={(e) => {
                    setSelectedVehicle(e.target.value);
                    setSelectedPlate("all");
                  }}
                  className="w-full px-3 py-2 text-[13px] border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-400"
                >
                  <option value="all">Semua Kendaraan</option>
                  <option value="__backup__">Kendaraan Lain / Cadangan</option>
                  {vehicleOptions.map((name) => (
                    <option key={name} value={name}>
                      {name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="min-w-[180px]">
                <label className="block text-[12.5px] font-medium text-slate-600 mb-1.5">
                  Pilih Plat Nomor
                </label>
                <select
                  value={selectedPlate}
                  onChange={(e) => setSelectedPlate(e.target.value)}
                  className="w-full px-3 py-2 text-[13px] font-mono border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-400"
                >
                  <option value="all">Semua Plat</option>
                  {plateOptions.map((plate) => (
                    <option key={plate} value={plate}>
                      {plate}
                    </option>
                  ))}
                </select>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          {
            label: "Total Revenue (Lunas)",
            value: formatRupiah(totalRevenue),
            color: "text-emerald-600",
            bg: "bg-emerald-50/50",
            border: "border-emerald-100",
          },
          {
            label: "Total Expense",
            value: formatRupiah(totalExpense),
            color: "text-rose-500",
            bg: "bg-rose-50/50",
            border: "border-rose-100",
          },
          {
            label: "Net Profit",
            value: formatRupiah(netProfit),
            color: "text-orange-600",
            bg: "bg-orange-50/50",
            border: "border-orange-100",
          },
          {
            label: "Profit Margin",
            value: `${profitMargin}%`,
            color: "text-violet-600",
            bg: "bg-violet-50/50",
            border: "border-violet-100",
          },
        ].map((card) => (
          <div
            key={card.label}
            className={`${card.bg} rounded-2xl border ${card.border} p-4 print:bg-white print:border-slate-200`}
          >
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
              {card.label}
            </p>
            <p
              className={`text-[17px] sm:text-[18px] font-extrabold truncate ${card.color}`}
              title={card.value}
            >
              {card.value}
            </p>
          </div>
        ))}
      </div>

      {/* Monthly Revenue Chart */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 no-print">
        <h3 className="text-[14.5px] font-semibold text-slate-800 mb-5">
          Grafik Pemasukan Bulanan {dateTo ? dateTo.slice(0, 4) : new Date().getFullYear()}
        </h3>
        {activeChartData.length === 0 ? (
          <div className="h-32 flex items-center justify-center text-[13px] text-slate-400">
            Belum ada pemasukan lunas pada tahun ini untuk kategori yang dipilih.
          </div>
        ) : (
          <div className="flex items-end gap-3 h-44">
            {activeChartData.map((item, i) => {
              const height = maxRev > 0 ? (item.revenue / maxRev) * 100 : 0;
              return (
                <div key={i} className="flex flex-col items-center gap-1 flex-1">
                  <p className="text-[10px] text-slate-400">
                    {formatRupiah(item.revenue)
                      .replace("Rp\u00a0", "Rp")
                      .replace(".000.000", " Jt")}
                  </p>
                  <div className="w-full flex items-end justify-center h-36">
                    <div
                      className="w-full bg-orange-600 rounded-t-lg hover:bg-orange-500 transition-colors"
                      style={{ height: `${height}%`, minHeight: "4px" }}
                      title={formatRupiah(item.revenue)}
                    />
                  </div>
                  <span className="text-[10.5px] text-slate-400">{item.month}</span>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Invoice breakdown table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden print:border-none print:shadow-none">
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
          <h3 className="text-[14.5px] font-semibold text-slate-800">Detail Invoice</h3>
          {reportType === "vehicle" && (selectedVehicle !== "all" || selectedPlate !== "all") && (
            <button
              type="button"
              onClick={() => {
                setSelectedVehicle("all");
                setSelectedPlate("all");
              }}
              className="text-[12px] font-semibold text-[#EA580C] hover:underline no-print"
            >
              Reset Filter
            </button>
          )}
        </div>
        <div className="overflow-x-auto hide-scrollbar">
          <table className="w-full">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200">
                {[
                  "Inv",
                  "Tanggal",
                  "Customer",
                  ...(reportType !== "all" ? ["Item / Unit"] : []),
                  "Revenue",
                  "Expense",
                  "Profit",
                  "Margin",
                  "Status",
                ].map((h) => (
                  <th
                    key={h}
                    className="text-left px-3 py-2.5 text-[10px] font-bold uppercase tracking-wider text-slate-400 whitespace-nowrap"
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {reportRows.length === 0 ? (
                <tr>
                  <td
                    colSpan={reportType !== "all" ? 9 : 8}
                    className="px-4 py-8 text-center text-[13px] text-slate-400"
                  >
                    Tidak ada data invoice untuk filter yang dipilih.
                  </td>
                </tr>
              ) : (
                reportRows.map(({ inv, invDate, matchedItems, revenue, expense, profit }) => {
                  const margin = revenue > 0 ? Math.round((profit / revenue) * 100) : 0;
                  const itemNames = matchedItems
                    .map((it) => {
                      const plate = reportType === "vehicle" ? getItemPlate(inv, it) : "";
                      return plate ? `${it.name} (${it.quantity}x) • ${plate}` : `${it.name} (${it.quantity}x)`;
                    })
                    .join(", ");
                  return (
                    <tr key={inv.id} className="hover:bg-slate-50/50 transition-colors">
                      <td className="px-3 py-2.5 text-[11.5px] font-medium text-orange-600 whitespace-nowrap">
                        {inv.invoiceNumber}
                      </td>
                      <td className="px-3 py-2.5 text-[11.5px] text-slate-500 whitespace-nowrap">
                        {invDate}
                      </td>
                      <td
                        className="px-3 py-2.5 text-[11.5px] text-slate-700 max-w-[140px] truncate"
                        title={inv.customerName}
                      >
                        {inv.customerName}
                      </td>
                      {reportType !== "all" && (
                        <td
                          className="px-3 py-2.5 text-[11.5px] text-slate-600 max-w-[180px] truncate"
                          title={itemNames}
                        >
                          {itemNames}
                        </td>
                      )}
                      <td className="px-3 py-2.5 text-[11.5px] font-semibold text-emerald-600 whitespace-nowrap">
                        {formatRupiah(revenue).replace(",00", "")}
                      </td>
                      <td className="px-3 py-2.5 text-[11.5px] text-rose-500 whitespace-nowrap">
                        {expense > 0 ? formatRupiah(expense).replace(",00", "") : "—"}
                      </td>
                      <td className="px-3 py-2.5 text-[11.5px] font-bold text-orange-700 whitespace-nowrap">
                        {profit > 0 ? formatRupiah(profit).replace(",00", "") : "—"}
                      </td>
                      <td className="px-3 py-2.5 text-[11.5px] text-violet-600 font-bold">
                        {profit > 0 ? `${margin}%` : "—"}
                      </td>
                      <td className="px-3 py-2.5 whitespace-nowrap">
                        <StatusBadge status={inv.status} />
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      <style jsx global>{`
        @media print {
          .no-print {
            display: none !important;
          }
          body {
            background: white !important;
          }
          .lg\\:ml-64 {
            margin-left: 0 !important;
          }
          main {
            padding: 0 !important;
          }
        }
        .hide-scrollbar::-webkit-scrollbar {
          display: none;
        }
        .hide-scrollbar {
          -ms-overflow-style: none;
          scrollbar-width: none;
        }
      `}</style>
    </div>
  );
}
