"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  Bell,
  CalendarCheck,
  CheckCircle2,
  Menu,
  Moon,
  RefreshCw,
  Sun,
} from "lucide-react";
import { calculateLateFee } from "@/lib/rental-agreement";
import { CurrencyInput } from "@/components/admin/FormFields";
import PushNotificationButton from "@/components/admin/PushNotificationButton";

interface TopbarProps {
  onToggleSidebar: () => void;
  onToggleMobileSidebar: () => void;
  userName?: string;
  userRole?: string;
}

interface PendingBookingNotif {
  id: string;
  bookingCode: string;
  customerName: string;
  vehicleName: string;
  startDate: string;
  pickupTime: string;
}

interface OverdueReturnNotif {
  id: string;
  invoiceNumber: string;
  renterName: string;
  vehicleName: string;
  endDate: string;
  endTime: string;
  dailyRate?: number;
  phone: string;
}

export default function AdminTopbar({
  onToggleSidebar,
  onToggleMobileSidebar,
  userName,
  userRole,
}: TopbarProps) {
  const isSuperAdmin =
    (userRole || "").toLowerCase() === "superadmin" ||
    (userRole || "").toLowerCase() === "super_admin";
  const isRunner = (userRole || "").toLowerCase() === "runner";
  const displayName =
    userName || (isSuperAdmin ? "Super Admin Desaka" : isRunner ? "Runner Desaka" : "Admin Desaka");
  const displayRole = isSuperAdmin ? "Super Admin" : isRunner ? "Runner" : "Admin";
  const avatarLetter = displayName.trim().charAt(0).toUpperCase() || "D";
  const pathname = usePathname();
  const [darkMode, setDarkMode] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [loadingNotifs, setLoadingNotifs] = useState(false);
  const [pendingBookings, setPendingBookings] = useState<PendingBookingNotif[]>([]);
  const [overdueReturns, setOverdueReturns] = useState<OverdueReturnNotif[]>([]);
  const [confirmReturnItem, setConfirmReturnItem] = useState<OverdueReturnNotif | null>(null);
  const [lateFeeInput, setLateFeeInput] = useState<number>(0);
  const [lateNote, setLateNote] = useState<string>("");
  const [markingReturn, setMarkingReturn] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const totalCount = pendingBookings.length + overdueReturns.length;

  const fetchNotifications = useCallback(async () => {
    setLoadingNotifs(true);
    try {
      const res = await fetch("/api/admin/notifications");
      if (!res.ok) return;
      const json = await res.json();
      setPendingBookings(isRunner ? [] : (json.pendingBookings ?? []));
      setOverdueReturns(json.overdueReturns ?? []);
    } catch {
      // silent
    } finally {
      setLoadingNotifs(false);
    }
  }, []);

  useEffect(() => {
    fetchNotifications();
  }, [fetchNotifications, pathname]);

  useEffect(() => {
    const triggerCronCheck = () => {
      fetch("/api/cron/notifications").catch(() => {});
    };
    triggerCronCheck();
    const timer = setInterval(triggerCronCheck, 5 * 60 * 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") setNotifOpen(false);
    };
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleEsc);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleEsc);
    };
  }, []);

  const openConfirmReturn = (ov: OverdueReturnNotif) => {
    const calc = calculateLateFee(ov.endDate, ov.endTime, ov.dailyRate || 0);
    setLateFeeInput(calc.isOverdue ? calc.suggestedFee : 0);
    setLateNote(calc.isOverdue ? calc.breakdownText : "");
    setConfirmReturnItem(ov);
  };

  const handleMarkReturned = async () => {
    if (!confirmReturnItem) return;
    setMarkingReturn(true);
    try {
      const res = await fetch(
        `/api/admin/notifications?contractId=${encodeURIComponent(confirmReturnItem.id)}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            returned: true,
            lateFee: lateFeeInput > 0 ? lateFeeInput : 0,
            lateNote,
          }),
        }
      );
      if (res.ok) {
        setOverdueReturns((prev) =>
          prev.filter((item) => item.id !== confirmReturnItem.id)
        );
        setConfirmReturnItem(null);
      }
    } catch {
      // silent
    } finally {
      setMarkingReturn(false);
    }
  };

  return (
    <header className="sticky top-0 z-20 bg-white border-b border-slate-200 px-4 lg:px-6 h-16 flex items-center gap-4">
      {/* Toggle sidebar (desktop) */}
      <button
        onClick={onToggleSidebar}
        className="hidden lg:flex p-2 rounded-lg hover:bg-slate-100 text-slate-500 transition-colors cursor-pointer"
        aria-label="Toggle sidebar"
      >
        <Menu size={20} />
      </button>

      {/* Toggle sidebar (mobile) */}
      <button
        onClick={onToggleMobileSidebar}
        className="flex lg:hidden p-2 rounded-lg hover:bg-slate-100 text-slate-500 transition-colors cursor-pointer"
        aria-label="Open menu"
      >
        <Menu size={20} />
      </button>

      <div className="flex-1" />

      <div className="ml-auto flex items-center gap-2">
        <PushNotificationButton />

        {/* Notifications Bell */}
        <div ref={dropdownRef} className="relative">
          <button
            type="button"
            onClick={() => {
              const next = !notifOpen;
              setNotifOpen(next);
              if (next) fetchNotifications();
            }}
            className="relative p-2 rounded-lg hover:bg-slate-100 text-slate-500 transition-colors cursor-pointer"
            aria-label="Notifikasi"
          >
            <Bell size={18} />
            {totalCount > 0 && (
              <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#EA580C] text-white text-[10px] font-bold flex items-center justify-center leading-none shadow-sm">
                {totalCount > 99 ? "99+" : totalCount}
              </span>
            )}
          </button>

          {notifOpen && (
            <div className="fixed left-3 right-3 top-[68px] sm:absolute sm:left-auto sm:right-0 sm:top-auto sm:mt-2 sm:w-96 rounded-2xl border border-slate-200 bg-white shadow-xl z-50 overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="text-[13.5px] font-bold text-slate-800">
                    Notifikasi
                  </span>
                  {totalCount > 0 && (
                    <span className="px-2 py-0.5 rounded-full bg-orange-100 text-[#C2410C] text-[11px] font-bold">
                      {totalCount} perlu tindakan
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={fetchNotifications}
                  className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-600 cursor-pointer"
                  title="Muat ulang"
                >
                  <RefreshCw
                    size={14}
                    className={loadingNotifs ? "animate-spin" : ""}
                  />
                </button>
              </div>

              <div
                data-lenis-prevent
                className="max-h-[70dvh] sm:max-h-[380px] overflow-y-auto divide-y divide-slate-100"
              >
                {totalCount === 0 ? (
                  <div className="p-6 text-center text-[12.5px] text-slate-400">
                    Semua aman! Tidak ada booking menunggu ACC atau keterlambatan pengembalian.
                  </div>
                ) : (
                  <>
                    {/* Pending Bookings */}
                    {pendingBookings.map((b) => (
                      <Link
                        key={`bk-${b.id}`}
                        href="/admin/bookings"
                        onClick={() => setNotifOpen(false)}
                        className="flex items-start gap-3 px-4 py-3 hover:bg-orange-50/50 transition-colors"
                      >
                        <span className="w-8 h-8 rounded-lg bg-amber-100 text-amber-700 flex items-center justify-center shrink-0 mt-0.5">
                          <CalendarCheck size={15} />
                        </span>
                        <div className="flex-1 min-w-0">
                          <p className="text-[12.5px] font-semibold text-slate-800 truncate">
                            Booking Masuk: {b.customerName}
                          </p>
                          <p className="text-[11.5px] text-slate-500 truncate">
                            {b.vehicleName} • {b.startDate} ({b.pickupTime})
                          </p>
                          <span className="inline-block mt-1 text-[10.5px] font-semibold text-[#C2410C]">
                            Klik untuk ACC / Tindak Lanjuti →
                          </span>
                        </div>
                      </Link>
                    ))}

                    {/* Overdue Vehicle Returns */}
                    {overdueReturns.map((ov) => (
                      <div
                        key={`ov-${ov.id}`}
                        className="flex items-start gap-3 px-4 py-3 bg-rose-50/30 hover:bg-rose-50/60 transition-colors"
                      >
                        <span className="w-8 h-8 rounded-lg bg-rose-100 text-rose-600 flex items-center justify-center shrink-0 mt-0.5">
                          <AlertTriangle size={15} />
                        </span>
                        <div className="flex-1 min-w-0">
                          <Link
                            href={`/admin/agreement?edit=${encodeURIComponent(ov.id)}`}
                            onClick={() => setNotifOpen(false)}
                            className="block"
                          >
                            <p className="text-[12.5px] font-semibold text-rose-700 truncate">
                              Terlambat Kembali: {ov.renterName}
                            </p>
                            <p className="text-[11.5px] text-slate-600 truncate">
                              {ov.vehicleName} • Jatuh tempo {ov.endDate} ({ov.endTime})
                            </p>
                          </Link>
                          <button
                            type="button"
                            onClick={() => openConfirmReturn(ov)}
                            className="mt-1.5 inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-emerald-600 text-white text-[11px] font-semibold hover:bg-emerald-700 cursor-pointer"
                          >
                            <CheckCircle2 size={12} />
                            Sudah Kembali
                          </button>
                        </div>
                      </div>
                    ))}
                  </>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Dark mode toggle */}
        <button
          onClick={() => setDarkMode((v) => !v)}
          className="p-2 rounded-lg hover:bg-slate-100 text-slate-500 transition-colors cursor-pointer"
          aria-label="Toggle dark mode"
        >
          {darkMode ? <Sun size={18} /> : <Moon size={18} />}
        </button>

      {/* Profile */}
        <div className="flex items-center gap-2.5 pl-1 pr-2 py-1">
          <div className="w-8 h-8 rounded-full bg-orange-100 flex items-center justify-center text-orange-700 font-semibold text-sm">
            {avatarLetter}
          </div>
          <div className="hidden md:block text-left">
            <p className="text-[13px] font-medium text-slate-700 leading-tight">{displayName}</p>
            <p className="text-[11px] text-slate-400 leading-tight">{displayRole}</p>
          </div>
        </div>
      </div>

      {/* Modal Konfirmasi Pengembalian + Denda Otomatis dari Notifikasi */}
      {confirmReturnItem && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[1px] flex items-center justify-center p-4"
          onClick={() => setConfirmReturnItem(null)}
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
                  Unit <strong>{confirmReturnItem.vehicleName}</strong> atas nama{" "}
                  <strong>{confirmReturnItem.renterName}</strong>.
                </p>
              </div>
            </div>

            {lateNote && (
              <div className="rounded-xl bg-rose-50 border border-rose-200 p-3 space-y-2">
                <div className="flex items-center justify-between text-[11.5px]">
                  <span className="font-bold text-rose-700">Denda Keterlambatan</span>
                  <span className="text-rose-600">10%/jam (&gt;6 jam = 1 hari)</span>
                </div>
                <p className="text-[11.5px] text-rose-700">{lateNote}</p>
                <CurrencyInput
                  value={lateFeeInput}
                  onChange={(val) => setLateFeeInput(val)}
                  placeholder="0"
                  className="border-rose-300 font-semibold"
                />
                <p className="text-[11px] text-slate-500">
                  Otomatis ditambahkan ke Invoice &amp; Agreement. Isi 0 jika ditoleransi.
                </p>
              </div>
            )}

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmReturnItem(null)}
                className="px-3.5 py-2 rounded-lg border border-slate-200 text-slate-600 text-[12.5px] font-semibold hover:bg-slate-50 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={markingReturn}
                onClick={handleMarkReturned}
                className="px-3.5 py-2 rounded-lg bg-emerald-600 text-white text-[12.5px] font-semibold hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
              >
                {markingReturn ? "Menyimpan..." : "Ya, Sudah Kembali"}
              </button>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
