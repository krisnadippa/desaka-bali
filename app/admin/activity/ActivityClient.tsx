"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Activity, Clock, RefreshCw, Search, Shield, UserCheck, Wrench } from "lucide-react";
import type { ActivityLogRecord } from "@/lib/activity-log";

function formatDateTimeWITA(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat("id-ID", {
    timeZone: "Asia/Makassar",
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).format(d);
}

function formatRelative(iso: string): string {
  const d = new Date(iso).getTime();
  if (Number.isNaN(d)) return "";
  const diffSec = Math.max(0, Math.floor((Date.now() - d) / 1000));
  if (diffSec < 60) return "Baru saja";
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin} menit lalu`;
  const diffHour = Math.floor(diffMin / 60);
  if (diffHour < 24) return `${diffHour} jam lalu`;
  const diffDay = Math.floor(diffHour / 24);
  return `${diffDay} hari lalu`;
}

function RoleBadge({ role }: { role: string }) {
  const r = (role || "admin").toLowerCase();
  if (r === "runner") {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-purple-50 text-purple-700 border border-purple-200">
        <Wrench size={11} />
        Runner
      </span>
    );
  }
  if (r === "superadmin" || r === "super_admin") {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-orange-50 text-orange-700 border border-orange-200">
        <Shield size={11} />
        Super Admin
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-sky-50 text-sky-700 border border-sky-200">
      <UserCheck size={11} />
      Admin
    </span>
  );
}

function ModuleBadge({ mod }: { mod: string }) {
  const colors: Record<string, string> = {
    Booking: "bg-amber-50 text-amber-700 border-amber-200",
    Invoice: "bg-emerald-50 text-emerald-700 border-emerald-200",
    Agreement: "bg-indigo-50 text-indigo-700 border-indigo-200",
    Pengembalian: "bg-rose-50 text-rose-700 border-rose-200",
    Expense: "bg-slate-100 text-slate-700 border-slate-200",
    Katalog: "bg-teal-50 text-teal-700 border-teal-200",
  };
  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold border ${
        colors[mod] || "bg-slate-50 text-slate-600 border-slate-200"
      }`}
    >
      {mod}
    </span>
  );
}

export default function ActivityClient({
  initialLogs,
}: {
  initialLogs: ActivityLogRecord[];
}) {
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");
  const [moduleFilter, setModuleFilter] = useState("All");
  const [refreshing, setRefreshing] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return initialLogs.filter((log) => {
      if (roleFilter !== "all" && log.actorRole.toLowerCase() !== roleFilter) {
        return false;
      }
      if (moduleFilter !== "All" && log.module !== moduleFilter) {
        return false;
      }
      if (!q) return true;
      return [log.actorName, log.actorEmail, log.action, log.module, log.detail]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q));
    });
  }, [initialLogs, search, roleFilter, moduleFilter]);

  const counts = useMemo(() => {
    let admin = 0;
    let runner = 0;
    for (const l of initialLogs) {
      const r = l.actorRole.toLowerCase();
      if (r === "runner") runner++;
      else if (r !== "superadmin" && r !== "super_admin") admin++;
    }
    return { total: admin + runner, admin, runner };
  }, [initialLogs]);

  const handleRefresh = () => {
    setRefreshing(true);
    router.refresh();
    setTimeout(() => setRefreshing(false), 600);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-[20px] font-bold text-slate-800 flex items-center gap-2">
            <Activity size={20} className="text-orange-600" />
            Aktivitas Admin &amp; Runner
          </h1>
          <p className="text-[13px] text-slate-500 mt-0.5">
            Pantau seluruh aktivitas yang dilakukan Admin dan Runner beserta waktu kejadiannya.
          </p>
        </div>
        <button
          type="button"
          onClick={handleRefresh}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-[13px] font-semibold text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer self-start sm:self-auto"
        >
          <RefreshCw size={14} className={refreshing ? "animate-spin text-orange-600" : ""} />
          Refresh
        </button>
      </div>

      {/* Ringkasan */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <p className="text-[11.5px] font-semibold text-slate-400 uppercase">Total Aktivitas</p>
          <p className="text-[22px] font-bold text-slate-800 mt-1 tabular-nums">{counts.total}</p>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <p className="text-[11.5px] font-semibold text-sky-600 uppercase">Aktivitas Admin</p>
          <p className="text-[22px] font-bold text-sky-700 mt-1 tabular-nums">{counts.admin}</p>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <p className="text-[11.5px] font-semibold text-purple-600 uppercase">Aktivitas Runner</p>
          <p className="text-[22px] font-bold text-purple-700 mt-1 tabular-nums">{counts.runner}</p>
        </div>
      </div>

      {/* Filter */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Cari nama staff, aksi, kode invoice/booking, atau customer..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-3 py-2.5 text-[13.5px] border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-400"
            />
          </div>
          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            className="px-3 py-2.5 text-[13.5px] border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-400"
          >
            <option value="all">Semua Role</option>
            <option value="admin">Admin</option>
            <option value="runner">Runner</option>
          </select>
          <select
            value={moduleFilter}
            onChange={(e) => setModuleFilter(e.target.value)}
            className="px-3 py-2.5 text-[13.5px] border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-400"
          >
            <option value="All">Semua Modul</option>
            <option value="Booking">Booking</option>
            <option value="Invoice">Invoice</option>
            <option value="Agreement">Agreement</option>
            <option value="Pengembalian">Pengembalian</option>
            <option value="Expense">Expense</option>
            <option value="Katalog">Katalog</option>
          </select>
        </div>
      </div>

      {/* Tabel Log */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200">
                <th className="text-left px-5 py-3 text-[11.5px] font-semibold uppercase tracking-wide text-slate-400 whitespace-nowrap">
                  Waktu (WITA)
                </th>
                <th className="text-left px-5 py-3 text-[11.5px] font-semibold uppercase tracking-wide text-slate-400">
                  Staff / Role
                </th>
                <th className="text-left px-5 py-3 text-[11.5px] font-semibold uppercase tracking-wide text-slate-400">
                  Modul
                </th>
                <th className="text-left px-5 py-3 text-[11.5px] font-semibold uppercase tracking-wide text-slate-400">
                  Aktivitas
                </th>
                <th className="text-left px-5 py-3 text-[11.5px] font-semibold uppercase tracking-wide text-slate-400">
                  Detail
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-5 py-16 text-center text-[13.5px] text-slate-400">
                    Belum ada aktivitas yang tercatat.
                  </td>
                </tr>
              ) : (
                filtered.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50/60 transition-colors">
                    <td className="px-5 py-3.5 whitespace-nowrap">
                      <div className="flex items-center gap-1.5 text-[12.5px] font-medium text-slate-700 tabular-nums">
                        <Clock size={13} className="text-slate-400 shrink-0" />
                        {formatDateTimeWITA(log.createdAt)}
                      </div>
                      <p className="text-[11px] text-slate-400 mt-0.5 pl-5">
                        {formatRelative(log.createdAt)}
                      </p>
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-[13px] font-semibold text-slate-800">
                          {log.actorName}
                        </span>
                        <RoleBadge role={log.actorRole} />
                      </div>
                      {log.actorEmail && (
                        <p className="text-[11.5px] text-slate-400 mt-0.5">{log.actorEmail}</p>
                      )}
                    </td>
                    <td className="px-5 py-3.5 whitespace-nowrap">
                      <ModuleBadge mod={log.module} />
                    </td>
                    <td className="px-5 py-3.5 whitespace-nowrap">
                      <span className="text-[13px] font-semibold text-slate-800">
                        {log.action}
                      </span>
                    </td>
                    <td className="px-5 py-3.5">
                      <p className="text-[13px] text-slate-600">{log.detail}</p>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
