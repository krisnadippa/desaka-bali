"use client";

import Link from "next/link";
import { useCallback, useState } from "react";
import {
  CheckCircle2,
  Clock,
  Edit2,
  MapPin,
  MessageCircle,
  PlusCircle,
  Search,
  Trash2,
  XCircle,
} from "lucide-react";
import { formatRupiah } from "@/lib/admin-data";
import { formatWhatsAppNumber } from "@/lib/rental-agreement";
import type { BookingRecord, BookingStatus } from "@/lib/booking-storage";
import { useToast } from "@/components/admin/Toast";
import Modal from "@/components/admin/Modal";
import Button from "@/components/admin/Button";

const STATUS_TABS: { value: "All" | BookingStatus; label: string }[] = [
  { value: "All", label: "Semua" },
  { value: "Pending", label: "Menunggu ACC" },
  { value: "Approved", label: "Disetujui" },
  { value: "Cancelled", label: "Dibatalkan" },
  { value: "Rejected", label: "Ditolak" },
];

export default function BookingsClient({
  initialBookings,
}: {
  initialBookings: BookingRecord[];
}) {
  const { showToast } = useToast();
  const [bookings, setBookings] = useState<BookingRecord[]>(initialBookings);
  const [statusFilter, setStatusFilter] = useState<"All" | BookingStatus>("All");
  const [search, setSearch] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [backupModal, setBackupModal] = useState<{
    booking: BookingRecord;
    errorMessage: string;
  } | null>(null);
  const [backupPlate, setBackupPlate] = useState("");

  const refreshBookings = useCallback(async () => {
    try {
      const res = await fetch("/api/bookings");
      const json = await res.json();
      if (res.ok && Array.isArray(json.list)) {
        setBookings(json.list);
      }
    } catch {
      // ignore
    }
  }, []);

  const handleAction = async (
    id: string,
    action: "approve" | "reject",
    customBackupPlate?: string
  ) => {
    setBusyId(id);
    try {
      const res = await fetch(`/api/bookings?id=${encodeURIComponent(id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          ...(customBackupPlate ? { backupPlate: customBackupPlate } : {}),
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        if (action === "approve" && json?.code === "UNIT_FULL") {
          const target = bookings.find((bk) => bk.id === id);
          if (target) {
            setBackupPlate("");
            setBackupModal({
              booking: target,
              errorMessage: json.error || "Unit utama sudah penuh pada jadwal ini.",
            });
            return;
          }
        }
        showToast(json?.error || "Gagal memproses booking", "error");
        return;
      }
      setBackupModal(null);
      setBackupPlate("");
      showToast(
        action === "approve"
          ? `Booking di-ACC${customBackupPlate ? ` (Unit Cadangan: ${customBackupPlate})` : ""}! Invoice ${json.booking?.invoiceNumber || ""} & antrean Agreement otomatis dibuat.`
          : "Booking ditolak.",
        "success"
      );
      await refreshBookings();
    } catch {
      showToast("Terjadi kesalahan saat memproses booking", "error");
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (id: string) => {
    setBusyId(id);
    try {
      const res = await fetch(`/api/bookings?id=${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        showToast("Gagal menghapus booking", "error");
        return;
      }
      showToast("Booking dihapus", "success");
      setBookings((prev) => prev.filter((b) => b.id !== id));
    } catch {
      showToast("Gagal menghapus booking", "error");
    } finally {
      setBusyId(null);
    }
  };

  const filtered = bookings.filter((b) => {
    const matchStatus = statusFilter === "All" || b.status === statusFilter;
    const q = search.trim().toLowerCase();
    const matchSearch =
      !q ||
      [
        b.bookingCode,
        b.customerName,
        b.customerPhone,
        b.deliveryLocation,
        b.vehicleName,
        b.invoiceNumber,
      ]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q));
    return matchStatus && matchSearch;
  });

  const pendingCount = bookings.filter((b) => b.status === "Pending").length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-[20px] font-bold text-slate-800">Booking Masuk</h1>
          <p className="text-[13px] text-slate-500 mt-0.5">
            ACC pesanan kendaraan dari customer untuk langsung membuat Invoice, mengunci tanggal kalender, dan meneruskannya ke Agreement.
          </p>
        </div>
        <Link
          href="/admin/bookings/create"
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#EA580C] text-white text-[13px] font-semibold hover:bg-[#C2410C] transition-colors shadow-sm"
        >
          <PlusCircle size={15} />
          Create Booking
        </Link>
      </div>

      {/* Filter Tabs + Search */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="inline-flex flex-wrap rounded-xl bg-slate-100 p-1 gap-1">
          {STATUS_TABS.map((tab) => {
            const active = statusFilter === tab.value;
            return (
              <button
                key={tab.value}
                type="button"
                onClick={() => setStatusFilter(tab.value)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-[12.5px] font-semibold transition-colors cursor-pointer ${
                  active
                    ? "bg-[#C2410C] text-white shadow-sm"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <span>{tab.label}</span>
                {tab.value === "Pending" && pendingCount > 0 && (
                  <span
                    className={`px-1.5 py-0.5 rounded-full text-[10.5px] font-bold ${
                      active
                        ? "bg-white text-[#C2410C]"
                        : "bg-orange-100 text-orange-700"
                    }`}
                  >
                    {pendingCount}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <div className="relative min-w-[240px] max-w-sm w-full lg:w-80">
          <Search
            size={15}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
          />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari kode, nama, no HP, kendaraan..."
            className="w-full pl-9 pr-3 py-2 text-[13px] border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500"
          />
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11.5px] font-semibold text-slate-500 uppercase tracking-wider">
                <th className="py-3 px-4">Kode</th>
                <th className="py-3 px-4">Pemesan &amp; Lokasi Antar</th>
                <th className="py-3 px-4">Kendaraan &amp; Jadwal</th>
                <th className="py-3 px-4">Estimasi</th>
                <th className="py-3 px-4">Pembayaran</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-[13px]">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-400">
                    Belum ada booking masuk.
                  </td>
                </tr>
              ) : (
                filtered.map((b) => {
                  const wa = formatWhatsAppNumber(b.customerPhone);
                  return (
                    <tr key={b.id} className="hover:bg-slate-50/70 align-top">
                      <td className="py-3.5 px-4 font-mono text-[12px] font-semibold text-slate-700 whitespace-nowrap">
                        {b.bookingCode}
                        {b.invoiceNumber && (
                          <div className="text-[11px] font-sans text-emerald-700 mt-0.5">
                            {b.invoiceNumber}
                          </div>
                        )}
                      </td>

                      <td className="py-3.5 px-4 space-y-1">
                        <div className="font-semibold text-slate-800">{b.customerName}</div>
                        <div className="text-[12px] text-slate-600 flex items-center gap-1.5">
                          <span>{b.customerPhone}</span>
                          {wa && (
                            <a
                              href={`https://wa.me/${wa}`}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 text-emerald-600 hover:text-emerald-700 font-semibold"
                            >
                              <MessageCircle size={13} />
                              WA
                            </a>
                          )}
                        </div>
                        <div className="text-[12px] text-slate-500 flex items-start gap-1 max-w-xs">
                          <MapPin size={12} className="mt-0.5 shrink-0 text-[#EA580C]" />
                          <div>
                            <span>{b.deliveryLocation}</span>
                            {b.mapsUrl && (
                              <a
                                href={b.mapsUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="block text-[11.5px] font-semibold text-[#C2410C] hover:underline mt-0.5"
                              >
                                Buka Google Maps ↗
                              </a>
                            )}
                          </div>
                        </div>
                        {b.notes && (
                          <div className="text-[11.5px] text-slate-400 italic">
                            Catatan: {b.notes}
                          </div>
                        )}
                      </td>

                      <td className="py-3.5 px-4 space-y-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-semibold text-slate-800">{b.vehicleName}</span>
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10.5px] font-semibold border ${
                              b.serviceMode === "with_driver"
                                ? "bg-sky-50 text-sky-700 border-sky-200"
                                : "bg-slate-100 text-slate-600 border-slate-200"
                            }`}
                          >
                            {b.serviceMode === "with_driver" ? "Dengan Driver" : "Lepas Kunci"}
                          </span>
                        </div>
                        <div className="text-[12px] text-slate-600 flex items-center gap-1">
                          <Clock size={12} className="text-[#B45309]" />
                          <span>
                            {b.startDate} ({b.pickupTime}) s/d {b.endDate} ({b.returnTime})
                          </span>
                        </div>
                        <div className="text-[11.5px] text-slate-500">
                          Durasi: <strong>{b.durationDays} hari</strong>
                        </div>
                      </td>

                      <td className="py-3.5 px-4 font-semibold text-slate-800 whitespace-nowrap">
                        {formatRupiah(b.totalPrice)}
                      </td>

                      <td className="py-3.5 px-4 whitespace-nowrap">
                        {b.paymentStatus === "Paid" ? (
                          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                            Lunas
                          </span>
                        ) : b.paymentStatus === "DP" ? (
                          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-700 border border-amber-200">
                            DP ({formatRupiah(b.paidAmount || 0)})
                          </span>
                        ) : b.paymentStatus === "Cancelled" ? (
                          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-rose-50 text-rose-700 border border-rose-200">
                            {(b.paidAmount || 0) > 0
                              ? `Dibatalkan (DP ${formatRupiah(b.paidAmount || 0)})`
                              : "Dibatalkan"}
                          </span>
                        ) : (
                          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-slate-100 text-slate-600 border border-slate-200">
                            Pending
                          </span>
                        )}
                      </td>

                      <td className="py-3.5 px-4">
                        {b.status === "Approved" ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                            <CheckCircle2 size={12} />
                            Disetujui
                          </span>
                        ) : b.status === "Cancelled" ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-rose-50 text-rose-700 border border-rose-200">
                            <XCircle size={12} />
                            Dibatalkan
                          </span>
                        ) : b.status === "Rejected" ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-rose-50 text-rose-700 border border-rose-200">
                            <XCircle size={12} />
                            Ditolak
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-700 border border-amber-200">
                            <Clock size={12} />
                            Menunggu ACC
                          </span>
                        )}
                      </td>

                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          {b.status === "Pending" && (
                            <>
                              <button
                                type="button"
                                disabled={busyId === b.id}
                                onClick={() => handleAction(b.id, "approve")}
                                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-[12px] font-semibold hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
                              >
                                <CheckCircle2 size={13} />
                                ACC
                              </button>
                              <button
                                type="button"
                                disabled={busyId === b.id}
                                onClick={() => handleAction(b.id, "reject")}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-50 text-rose-600 border border-rose-200 text-[12px] font-semibold hover:bg-rose-100 disabled:opacity-50 cursor-pointer"
                              >
                                <XCircle size={13} />
                                Tolak
                              </button>
                            </>
                          )}
                          {b.status === "Approved" && b.invoiceId && (
                            <>
                              <Link
                                href={`/admin/invoice/${encodeURIComponent(b.invoiceId)}`}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 text-slate-700 text-[12px] font-semibold hover:bg-slate-200"
                              >
                                Lihat Invoice
                              </Link>
                              {b.serviceMode !== "with_driver" && (
                                <Link
                                  href={`/admin/agreement?fromInvoice=${encodeURIComponent(b.invoiceId)}`}
                                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#C2410C] text-white text-[12px] font-semibold hover:bg-[#9A3412]"
                                >
                                  Proses Agreement
                                </Link>
                              )}
                            </>
                          )}
                          <Link
                            href={`/admin/bookings/create?id=${encodeURIComponent(b.id)}`}
                            title="Edit booking"
                            className="p-1.5 rounded-lg text-slate-400 hover:bg-orange-50 hover:text-[#EA580C] transition-colors"
                          >
                            <Edit2 size={14} />
                          </Link>
                          <button
                            type="button"
                            disabled={busyId === b.id}
                            onClick={() => handleDelete(b.id)}
                            title="Hapus booking"
                            className="p-1.5 rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600 transition-colors cursor-pointer"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal Input DK Unit Cadangan */}
      <Modal
        isOpen={Boolean(backupModal)}
        onClose={() => {
          setBackupModal(null);
          setBackupPlate("");
        }}
        title="Unit Penuh — Gunakan Unit Cadangan"
        size="md"
      >
        {backupModal && (
          <div className="space-y-4">
            <div className="rounded-xl bg-amber-50 border border-amber-200 p-3.5 text-[12.5px] text-amber-900 leading-relaxed">
              {backupModal.errorMessage}
            </div>
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 text-[12.5px] space-y-1">
              <p className="font-semibold text-slate-800">
                {backupModal.booking.bookingCode} • {backupModal.booking.customerName}
              </p>
              <p className="text-slate-600">
                {backupModal.booking.vehicleName} ({backupModal.booking.startDate} s/d{" "}
                {backupModal.booking.endDate})
              </p>
            </div>
            <div>
              <label className="block text-[13px] font-semibold text-slate-700 mb-1.5">
                Nomor Plat (DK) Unit Cadangan *
              </label>
              <input
                type="text"
                value={backupPlate}
                onChange={(e) => setBackupPlate(e.target.value.toUpperCase())}
                placeholder="Contoh: DK 9999 CD"
                className="w-full px-3.5 py-2.5 text-[13.5px] font-mono uppercase border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-400"
              />
              <p className="text-[11.5px] text-slate-500 mt-1.5">
                Booking akan tetap diproses ke Invoice &amp; Agreement dengan plat cadangan ini, dan di Laporan Keuangan masuk kategori <strong>Kendaraan Lain / Cadangan</strong> (tidak masuk ke unit armada utama).
              </p>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button
                variant="outline"
                onClick={() => {
                  setBackupModal(null);
                  setBackupPlate("");
                }}
              >
                Batal
              </Button>
              <Button
                disabled={!backupPlate.trim() || busyId === backupModal.booking.id}
                loading={busyId === backupModal.booking.id}
                onClick={() =>
                  handleAction(backupModal.booking.id, "approve", backupPlate.trim())
                }
              >
                ACC dengan Unit Cadangan
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
