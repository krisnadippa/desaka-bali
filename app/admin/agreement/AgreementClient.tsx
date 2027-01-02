"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import * as XLSX from "xlsx";
import {
  ArrowRight,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Edit3,
  ExternalLink,
  FileSpreadsheet,
  FileText,
  History,
  ImagePlus,
  MessageCircle,
  PlusCircle,
  Save,
  Search,
  Trash2,
  X,
} from "lucide-react";
import type { Vehicle } from "@/lib/admin-data";
import {
  calculateLateFee,
  calculateRentalFinancials,
  compressImageToBase64,
  createDefaultRentalFormData,
  DEFAULT_RENTAL_RULES,
  formatIDR,
  formatWhatsAppNumber,
  RentalContractRecord,
  RentalFormData,
} from "@/lib/rental-agreement";
import VehicleConditionDiagram from "@/components/admin/agreement/VehicleConditionDiagram";
import FuelIndicator from "@/components/admin/agreement/FuelIndicator";
import SignaturePad from "@/components/admin/agreement/SignaturePad";
import { useToast } from "@/components/admin/Toast";
import { CurrencyInput } from "@/components/admin/FormFields";
import { parseVehicleMeta } from "@/lib/vehicle-meta";

type AgreementTab = "form" | "pending" | "history";

const LOCAL_AGREEMENTS_KEY = "desaka_agreements_local";

function readLocalAgreementCache(): RentalContractRecord[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(LOCAL_AGREEMENTS_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function upsertLocalAgreementCache(record: RentalContractRecord) {
  if (typeof window === "undefined") return;
  try {
    const list = readLocalAgreementCache().filter((r) => r.id !== record.id);
    list.unshift(record);
    window.localStorage.setItem(LOCAL_AGREEMENTS_KEY, JSON.stringify(list));
  } catch {
    // ignore quota errors
  }
}

function removeLocalAgreementCache(id: string) {
  if (typeof window === "undefined") return;
  try {
    const list = readLocalAgreementCache().filter((r) => r.id !== id);
    window.localStorage.setItem(LOCAL_AGREEMENTS_KEY, JSON.stringify(list));
  } catch {
    // ignore
  }
}

interface PendingVehicleInvoice {
  id: string;
  invoiceNumber: string;
  customerName: string;
  customerPhone: string;
  customerEmail: string;
  address?: string;
  deliveryLocation?: string;
  mapsUrl?: string;
  startTime?: string;
  endTime?: string;
  endDate?: string;
  invoiceDate: string;
  dueDate: string;
  status: string;
  paymentType: string;
  dpAmount: number;
  paidFull?: boolean;
  paidRemainingAmount?: number;
  deliveryFee?: number;
  discount: number;
  grandTotal: number;
  vehicleItem: {
    name: string;
    description: string;
    policeNumber?: string;
    quantity: number;
    price: number;
    subtotal: number;
  };
}

export default function AgreementClient({ vehicles }: { vehicles: Vehicle[] }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { showToast } = useToast();

  const editIdParam = searchParams.get("edit") || searchParams.get("ref") || "";
  const fromInvoiceParam = searchParams.get("fromInvoice") || "";
  const rawTab = searchParams.get("tab");
  const tabParam: AgreementTab =
    rawTab === "history" ? "history" : rawTab === "pending" ? "pending" : "form";

  const [activeTab, setActiveTab] = useState<AgreementTab>(tabParam);
  const [editingId, setEditingId] = useState<string>(editIdParam);
  const [form, setForm] = useState<RentalFormData>(() =>
    createDefaultRentalFormData()
  );
  const [loadingEdit, setLoadingEdit] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editingRules, setEditingRules] = useState(false);
  const [successModal, setSuccessModal] = useState<{
    id: string;
    invoiceNumber: string;
  } | null>(null);

  // Pending vehicle invoices (belum diproses agreement)
  const [pendingList, setPendingList] = useState<PendingVehicleInvoice[]>([]);
  const [loadingPending, setLoadingPending] = useState(false);
  const [pendingSearch, setPendingSearch] = useState("");

  // History state
  const [historyList, setHistoryList] = useState<RentalContractRecord[]>([]);
  const [historyTotal, setHistoryTotal] = useState(0);
  const [historyPage, setHistoryPage] = useState(1);
  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [exportingExcel, setExportingExcel] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<RentalContractRecord | null>(
    null
  );
  const [deleting, setDeleting] = useState(false);

  // Sync URL edit & tab params
  useEffect(() => {
    if (!editIdParam && !fromInvoiceParam) {
      setActiveTab(tabParam);
    }
  }, [tabParam, editIdParam, fromInvoiceParam]);

  const prefillFromInvoice = useCallback(
    (inv: PendingVehicleInvoice) => {
      const defaults = createDefaultRentalFormData();
      const matchedVehicle = vehicles.find(
        (v) =>
          v.name.toLowerCase().trim() ===
          (inv.vehicleItem?.name || "").toLowerCase().trim()
      );
      const startDate = inv.invoiceDate || defaults.startDate;
      const days = Math.max(1, Number(inv.vehicleItem?.quantity || 1));
      const startObj = new Date(`${startDate}T12:00:00.000Z`);
      let endDate = inv.endDate || defaults.endDate;
      if (!inv.endDate && !Number.isNaN(startObj.getTime())) {
        const endObj = new Date(startObj);
        endObj.setUTCDate(endObj.getUTCDate() + days);
        endDate = endObj.toISOString().split("T")[0];
      }

      const startTime = inv.startTime || defaults.startTime;
      const endTime = inv.endTime || defaults.endTime;

      const dailyRate = Number(
        inv.vehicleItem?.price ?? matchedVehicle?.pricePerDay ?? 0
      );
      const deliveryFee = Number(inv.deliveryFee || 0);
      const discount = Number(inv.discount || 0);
      const baseFin = calculateRentalFinancials({
        startDate,
        startTime,
        endDate,
        endTime,
        dailyRate,
        additionalCharge: deliveryFee,
        discount,
        deposit: 0,
        amountPaidNow: 0,
      });

      const statusLower = String(inv.status || "").toLowerCase();
      const isPaidFull =
        Boolean(inv.paidFull) || statusLower === "paid" || statusLower === "lunas";
      const amountPaidNow = isPaidFull
        ? Number(inv.grandTotal || 0) || baseFin.totalPayment
        : inv.paymentType === "DP"
          ? Number(inv.dpAmount || 0) + Number(inv.paidRemainingAmount || 0)
          : 0;

      const fin = calculateRentalFinancials({
        startDate,
        startTime,
        endDate,
        endTime,
        dailyRate,
        additionalCharge: deliveryFee,
        discount,
        deposit: 0,
        amountPaidNow,
      });

      setEditingId("");
      setForm({
        ...defaults,
        invoiceId: inv.id,
        invoiceNumber: inv.invoiceNumber,
        renterName: inv.customerName || "",
        phone: inv.customerPhone || "",
        email: inv.customerEmail || "",
        address: inv.address || "",
        deliveryLocation: inv.deliveryLocation || inv.address || "",
        mapsUrl: inv.mapsUrl || "",
        vehicleId: matchedVehicle?.id || "",
        vehicleName: inv.vehicleItem?.name || matchedVehicle?.name || "",
        policeNumber: inv.vehicleItem?.policeNumber || "",
        startDate,
        startTime,
        endDate,
        endTime,
        dailyRate,
        additionalCharge: deliveryFee,
        discount,
        amountPaidNow,
        ...fin,
      });
      setActiveTab("form");
    },
    [vehicles]
  );

  useEffect(() => {
    if (fromInvoiceParam && !editIdParam) {
      setActiveTab("form");
      setLoadingEdit(true);
      fetch(`/api/sign-data?fromInvoice=${encodeURIComponent(fromInvoiceParam)}`)
        .then((res) => res.json())
        .then((json) => {
          if (json?.existingContract?.data) {
            setEditingId(json.existingContract.id);
            setForm({
              ...createDefaultRentalFormData(),
              ...json.existingContract.data,
            });
          } else if (json?.invoice) {
            prefillFromInvoice(json.invoice);
          } else {
            showToast("Data invoice tidak ditemukan", "error");
          }
        })
        .catch(() => showToast("Gagal memuat data invoice", "error"))
        .finally(() => setLoadingEdit(false));
    }
  }, [fromInvoiceParam, editIdParam, prefillFromInvoice, showToast]);

  useEffect(() => {
    if (editIdParam) {
      setActiveTab("form");
      setEditingId(editIdParam);
      setLoadingEdit(true);
      fetch(`/api/sign-data?id=${encodeURIComponent(editIdParam)}`)
        .then((res) => res.json())
        .then((json) => {
          if (json?.data) {
            const loaded: RentalFormData = {
              ...createDefaultRentalFormData(),
              ...json.data,
            };
            if (!loaded.returned && !loaded.cancelled && !(Number(loaded.lateFee) > 0)) {
              const calc = calculateLateFee(
                loaded.endDate,
                loaded.endTime,
                Number(loaded.dailyRate) || 0
              );
              if (calc.isOverdue && calc.suggestedFee > 0) {
                const fin = calculateRentalFinancials({
                  startDate: loaded.startDate,
                  startTime: loaded.startTime,
                  endDate: loaded.endDate,
                  endTime: loaded.endTime,
                  dailyRate: Number(loaded.dailyRate) || 0,
                  additionalCharge: Number(loaded.additionalCharge) || 0,
                  lateFee: calc.suggestedFee,
                  discount: Number(loaded.discount) || 0,
                  deposit: Number(loaded.deposit) || 0,
                  amountPaidNow: Number(loaded.amountPaidNow) || 0,
                });
                setForm({
                  ...loaded,
                  lateFee: calc.suggestedFee,
                  lateNote: calc.breakdownText,
                  ...fin,
                });
                return;
              }
            }
            setForm(loaded);
          } else {
            showToast("Data kontrak tidak ditemukan", "error");
          }
        })
        .catch(() => showToast("Gagal memuat data kontrak", "error"))
        .finally(() => setLoadingEdit(false));
    }
  }, [editIdParam, showToast]);

  // Debounce search 400ms
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setHistoryPage(1);
    }, 400);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const fetchHistory = useCallback(async () => {
    setLoadingHistory(true);
    try {
      const params = new URLSearchParams({
        page: String(historyPage),
        limit: "10",
      });
      if (debouncedSearch) params.set("search", debouncedSearch);
      const res = await fetch(`/api/sign-data?${params.toString()}`);
      const json = await res.json();
      if (res.ok) {
        const serverList: RentalContractRecord[] = json.list ?? [];
        if (serverList.length > 0) {
          setHistoryList(serverList);
          setHistoryTotal(json.total ?? serverList.length);
        } else {
          const cached = readLocalAgreementCache();
          const q = debouncedSearch.toLowerCase();
          const filtered = q
            ? cached.filter((c) =>
                [c.data.renterName, c.data.vehicleName, c.data.policeNumber, c.data.invoiceNumber]
                  .filter(Boolean)
                  .some((v) => String(v).toLowerCase().includes(q))
              )
            : cached;
          setHistoryList(filtered.slice((historyPage - 1) * 10, historyPage * 10));
          setHistoryTotal(filtered.length);
        }
      }
    } catch {
      showToast("Gagal memuat riwayat penyewaan", "error");
    } finally {
      setLoadingHistory(false);
    }
  }, [historyPage, debouncedSearch, showToast]);

  const fetchPending = useCallback(async () => {
    setLoadingPending(true);
    try {
      const res = await fetch("/api/sign-data?pending=true");
      const json = await res.json();
      if (res.ok) {
        setPendingList(json.list ?? []);
      }
    } catch {
      // silent fallback
    } finally {
      setLoadingPending(false);
    }
  }, []);

  useEffect(() => {
    fetchPending();
  }, [fetchPending]);

  useEffect(() => {
    if (activeTab === "history") {
      fetchHistory();
    } else if (activeTab === "pending") {
      fetchPending();
    }
  }, [activeTab, fetchHistory, fetchPending]);

  const updateFormWithFinancials = (
    patch: Partial<RentalFormData>
  ) => {
    setForm((prev) => {
      const next = { ...prev, ...patch };
      // Ensure endDate >= startDate
      if (next.startDate && next.endDate && next.endDate < next.startDate) {
        next.endDate = next.startDate;
      }
      const fin = calculateRentalFinancials({
        startDate: next.startDate,
        startTime: next.startTime,
        endDate: next.endDate,
        endTime: next.endTime,
        dailyRate: next.dailyRate,
        additionalCharge: next.additionalCharge,
        lateFee: next.lateFee || 0,
        discount: next.discount,
        deposit: next.deposit,
        amountPaidNow: next.amountPaidNow,
      });
      return { ...next, ...fin };
    });
  };

  const handleVehicleSelect = (vehicleId: string) => {
    if (vehicleId === "__backup__") {
      updateFormWithFinancials({
        vehicleId: "__backup__",
        vehicleName: "",
        policeNumber: "",
        dailyRate: 0,
      });
      return;
    }
    const found = vehicles.find((v) => v.id === vehicleId);
    if (!found) {
      updateFormWithFinancials({ vehicleId: "" });
      return;
    }
    updateFormWithFinancials({
      vehicleId: found.id,
      vehicleName: found.name,
      dailyRate: found.pricePerDay || form.dailyRate,
    });
  };

  const handlePhotoUpload = async (
    category: "ktpPhotos" | "carPhotos",
    files: FileList | null
  ) => {
    if (!files || files.length === 0) return;
    const maxPhotos = category === "carPhotos" ? 5 : 2;
    const current = form[category] ?? [];
    const remainingSlots = maxPhotos - current.length;
    if (remainingSlots <= 0) {
      showToast(`Maksimal ${maxPhotos} foto untuk kategori ini`, "error");
      return;
    }

    const selected = Array.from(files).slice(0, remainingSlots);
    try {
      const compressed = await Promise.all(
        selected.map((file) => compressImageToBase64(file))
      );
      setForm((prev) => ({
        ...prev,
        [category]: [...(prev[category] ?? []), ...compressed].slice(0, maxPhotos),
      }));
    } catch {
      showToast("Gagal memproses foto", "error");
    }
  };

  const saveContract = async (): Promise<{ id: string; data: RentalFormData } | null> => {
    if (!form.renterName.trim()) {
      showToast("Nama penyewa wajib diisi", "error");
      return null;
    }
    if (!form.vehicleName.trim()) {
      showToast("Nama kendaraan wajib diisi", "error");
      return null;
    }
    setSaving(true);
    try {
      const url = editingId
        ? `/api/sign-data?id=${encodeURIComponent(editingId)}`
        : "/api/sign-data";
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ data: form }),
      });
      const json = await res.json();
      if (!res.ok) {
        showToast(json.error || "Gagal menyimpan agreement", "error");
        return null;
      }
      setEditingId(json.id);
      upsertLocalAgreementCache({
        id: json.id,
        data: json.data,
        createdAt: json.createdAt || new Date().toISOString(),
      });
      fetchPending();
      return { id: json.id, data: json.data };
    } catch {
      showToast("Terjadi kesalahan saat menyimpan", "error");
      return null;
    } finally {
      setSaving(false);
    }
  };

  const handleSaveAndShowInvoice = async (e: React.FormEvent) => {
    e.preventDefault();
    const saved = await saveContract();
    if (!saved) return;
    showToast("Agreement berhasil disimpan", "success");
    setSuccessModal({
      id: saved.id,
      invoiceNumber: saved.data.invoiceNumber || saved.id,
    });
  };

  const handleShareWhatsApp = async () => {
    const saved = await saveContract();
    if (!saved) return;
    const waNumber = formatWhatsAppNumber(form.phone);
    if (!waNumber) {
      showToast("Masukkan nomor HP penyewa untuk kirim WhatsApp", "error");
      return;
    }
    const signUrl = `${window.location.origin}/customer-sign?ref=${saved.id}`;
    const d = saved.data;
    const message = [
      `Halo *${d.renterName || "Customer"}*,`,
      ``,
      `Berikut adalah Perjanjian Sewa Kendaraan *Desaka Bali* untuk pesanan Anda:`,
      `• No. Invoice: *${d.invoiceNumber}*`,
      `• Kendaraan: *${d.vehicleName}*${d.policeNumber ? ` (${d.policeNumber})` : ""}`,
      `• Mulai Sewa: ${d.startDate} (${d.startTime})`,
      `• Selesai Sewa: ${d.endDate} (${d.endTime})`,
      `• Total Pembayaran: ${formatIDR(d.totalPayment)}`,
      ``,
      `Silakan tinjau kelengkapan kendaraan, indikator BBM, serta berikan tanda tangan digital Anda pada tautan berikut:`,
      ``,
      `${signUrl}`,
      ``,
      `Terima kasih telah mempercayakan perjalanan Anda bersama *Desaka Bali*.`,
    ].join("\n");
    window.open(
      `https://wa.me/${waNumber}?text=${encodeURIComponent(message)}`,
      "_blank",
      "noopener,noreferrer"
    );
    showToast("Link tanda tangan siap dibagikan ke WhatsApp", "success");
  };

  const handleNewAgreement = () => {
    setEditingId("");
    setForm(createDefaultRentalFormData());
    setActiveTab("form");
    router.replace("/admin/agreement");
  };

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await fetch(
        `/api/sign-data?id=${encodeURIComponent(deleteTarget.id)}`,
        { method: "DELETE" }
      );
      if (res.ok) {
        removeLocalAgreementCache(deleteTarget.id);
      }
      if (!res.ok) {
        showToast("Gagal menghapus data kontrak", "error");
        return;
      }
      showToast("Kontrak berhasil dihapus", "success");
      setDeleteTarget(null);
      fetchHistory();
    } catch {
      showToast("Terjadi kesalahan saat menghapus", "error");
    } finally {
      setDeleting(false);
    }
  };

  const handleDownloadExcel = async () => {
    setExportingExcel(true);
    try {
      const params = new URLSearchParams({ all: "true" });
      if (debouncedSearch) params.set("search", debouncedSearch);
      const res = await fetch(`/api/sign-data?${params.toString()}`);
      const json = await res.json();
      if (!res.ok) {
        showToast("Gagal mengambil data untuk Excel", "error");
        return;
      }

      const records: RentalContractRecord[] = json.list ?? [];
      const rows = records.map((rec) => [
        rec.data.invoiceNumber || rec.id,
        rec.data.renterName || "-",
        String(rec.data.phone || ""),
      ]);

      const ws = XLSX.utils.aoa_to_sheet([
        ["ID Invoice", "Nama Customer", "No Telepon"],
        ...rows,
      ]);

      // Format kolom No Telepon (kolom C / index 2) sebagai teks (@) agar angka 0 di depan tetap utuh
      const range = XLSX.utils.decode_range(ws["!ref"] || "A1:C1");
      for (let r = 1; r <= range.e.r; r++) {
        const cellAddr = XLSX.utils.encode_cell({ r, c: 2 });
        if (ws[cellAddr]) {
          ws[cellAddr].t = "s";
          ws[cellAddr].z = "@";
        }
      }

      ws["!cols"] = [{ wch: 22 }, { wch: 28 }, { wch: 20 }];
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, "Daftar Invoice");

      const todayStr = new Date().toISOString().split("T")[0];
      XLSX.writeFile(wb, `Daftar_Invoice_${todayStr}.xlsx`);
      showToast("File Excel berhasil diunduh", "success");
    } catch {
      showToast("Gagal mengekspor Excel", "error");
    } finally {
      setExportingExcel(false);
    }
  };

  const totalPages = Math.max(1, Math.ceil(historyTotal / 10));

  const getSignatureBadge = (data: RentalFormData) => {
    if (data.cancelled) {
      return (
        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-rose-50 text-rose-700 border border-rose-200">
          Dibatalkan
        </span>
      );
    }
    const hasRental = Boolean(data.signatureRental);
    const hasRenter = Boolean(data.signatureRenter);
    if (hasRental && hasRenter) {
      return (
        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
          Sudah Ditandatangani
        </span>
      );
    }
    if (hasRental || hasRenter) {
      return (
        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-700 border border-amber-200">
          Tanda Tangan Parsial
        </span>
      );
    }
    return (
      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-rose-50 text-rose-700 border border-rose-200">
        Belum Ditandatangani
      </span>
    );
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-[20px] font-bold text-slate-800">
          {activeTab === "pending"
            ? "Agreement Belum Diproses"
            : activeTab === "history"
              ? "Daftar Agreement"
              : editingId
                ? "Edit Agreement"
                : "Buat Agreement"}
        </h1>
        <p className="text-[13px] text-slate-500 mt-0.5">
          Kelola perjanjian sewa kendaraan, kondisi mobil, dan tanda tangan digital Desaka.
        </p>
      </div>

      {/* TAB 1: FORM */}
      {activeTab === "form" && (
        <form onSubmit={handleSaveAndShowInvoice} className="space-y-6">
          {!editingId && form.invoiceId && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-[13px] text-emerald-800">
              <span>
                Terhubung otomatis dengan Invoice Kendaraan:{" "}
                <strong>{form.invoiceNumber}</strong> — data penyewa, kendaraan &amp; harga sudah disinkronkan.
              </span>
              <button
                type="button"
                onClick={handleNewAgreement}
                className="text-[12px] font-semibold underline hover:text-emerald-950 cursor-pointer"
              >
                Reset Form
              </button>
            </div>
          )}

          {editingId && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-orange-50 border border-orange-200 px-4 py-3 text-[13px] text-orange-800">
              <span>
                Mode Edit Agreement: <strong>{form.invoiceNumber}</strong> (Ref:{" "}
                <code>{editingId}</code>)
              </span>
              <button
                type="button"
                onClick={handleNewAgreement}
                className="text-[12px] font-semibold underline hover:text-orange-950 cursor-pointer"
              >
                + Buat Agreement Baru
              </button>
            </div>
          )}

          {loadingEdit ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-slate-500 text-[13.5px]">
              Memuat data agreement...
            </div>
          ) : (
            <>
              {/* 1. Data Penyewa & Kendaraan */}
              <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
                {/* Data Penyewa */}
                <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
                  <h2 className="text-[15px] font-bold text-slate-800 border-b border-slate-100 pb-2.5">
                    1. Data Penyewa
                  </h2>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <label className="sm:col-span-2 flex flex-col gap-1">
                      <span className="text-[12px] font-semibold text-slate-600">
                        Nama Penyewa *
                      </span>
                      <input
                        type="text"
                        required
                        value={form.renterName}
                        onChange={(e) =>
                          setForm((p) => ({ ...p, renterName: e.target.value }))
                        }
                        placeholder="Nama lengkap sesuai KTP/Passport"
                        className="rounded-lg border border-slate-300 px-3 py-2 text-[13.5px] focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500"
                      />
                    </label>

                    <label className="flex flex-col gap-1">
                      <span className="text-[12px] font-semibold text-slate-600">
                        Jenis Identitas
                      </span>
                      <select
                        value={form.idType}
                        onChange={(e) =>
                          setForm((p) => ({ ...p, idType: e.target.value }))
                        }
                        className="rounded-lg border border-slate-300 px-3 py-2 text-[13.5px] bg-white focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500"
                      >
                        <option value="KTP">KTP</option>
                        <option value="Passport">Passport</option>
                        <option value="SIM">SIM</option>
                        <option value="KITAS">KITAS</option>
                      </select>
                    </label>

                    <label className="flex flex-col gap-1">
                      <span className="text-[12px] font-semibold text-slate-600">
                        Nomor Identitas
                      </span>
                      <input
                        type="text"
                        value={form.idNumber}
                        onChange={(e) =>
                          setForm((p) => ({ ...p, idNumber: e.target.value }))
                        }
                        placeholder="NIK / No. Passport"
                        className="rounded-lg border border-slate-300 px-3 py-2 text-[13.5px] focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500"
                      />
                    </label>

                    <label className="flex flex-col gap-1">
                      <span className="text-[12px] font-semibold text-slate-600">
                        No. HP / WhatsApp
                      </span>
                      <input
                        type="text"
                        value={form.phone}
                        onChange={(e) =>
                          setForm((p) => ({ ...p, phone: e.target.value }))
                        }
                        placeholder="081234567890"
                        className="rounded-lg border border-slate-300 px-3 py-2 text-[13.5px] focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500"
                      />
                    </label>

                    <label className="flex flex-col gap-1">
                      <span className="text-[12px] font-semibold text-slate-600">
                        Email
                      </span>
                      <input
                        type="email"
                        value={form.email}
                        onChange={(e) =>
                          setForm((p) => ({ ...p, email: e.target.value }))
                        }
                        placeholder="customer@email.com"
                        className="rounded-lg border border-slate-300 px-3 py-2 text-[13.5px] focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500"
                      />
                    </label>

                    <label className="sm:col-span-2 flex flex-col gap-1">
                      <span className="text-[12px] font-semibold text-slate-600">
                        Alamat / Hotel Menginap
                      </span>
                      <input
                        type="text"
                        value={form.address}
                        onChange={(e) =>
                          setForm((p) => ({ ...p, address: e.target.value }))
                        }
                        placeholder="Alamat tempat tinggal / nama hotel di Bali"
                        className="rounded-lg border border-slate-300 px-3 py-2 text-[13.5px] focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500"
                      />
                    </label>
                  </div>
                </div>

                {/* Data Kendaraan & Jadwal */}
                <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
                  <h2 className="text-[15px] font-bold text-slate-800 border-b border-slate-100 pb-2.5">
                    2. Kendaraan &amp; Jadwal Sewa
                  </h2>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <label className="sm:col-span-2 flex flex-col gap-1">
                      <span className="text-[12px] font-semibold text-slate-600">
                        Pilih dari Armada (Opsional)
                      </span>
                      <select
                        value={form.vehicleId}
                        onChange={(e) => handleVehicleSelect(e.target.value)}
                        className="rounded-lg border border-slate-300 px-3 py-2 text-[13.5px] bg-white focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500"
                      >
                        <option value="">-- Input Manual / Pilih Kendaraan --</option>
                        {vehicles.map((v) => (
                          <option key={v.id} value={v.id}>
                            {v.name} ({formatIDR(v.pricePerDay)}/hari)
                          </option>
                        ))}
                        <option value="__backup__">Kendaraan Lain / Cadangan (Input Manual)</option>
                      </select>
                    </label>

                    <label className="flex flex-col gap-1">
                      <span className="text-[12px] font-semibold text-slate-600">
                        Nama Kendaraan *
                      </span>
                      <input
                        type="text"
                        required
                        value={form.vehicleName}
                        onChange={(e) =>
                          setForm((p) => ({ ...p, vehicleName: e.target.value }))
                        }
                        placeholder="Contoh: Toyota Avanza / Innova Zenix"
                        className="rounded-lg border border-slate-300 px-3 py-2 text-[13.5px] focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500"
                      />
                    </label>

                    <label className="flex flex-col gap-1">
                      <span className="text-[12px] font-semibold text-slate-600">
                        Nomor Polisi (Plat)
                      </span>
                      {(() => {
                        const matchedVeh =
                          form.vehicleId === "__backup__"
                            ? undefined
                            : vehicles.find(
                                (v) =>
                                  (form.vehicleId && v.id === form.vehicleId) ||
                                  v.name.toLowerCase() === (form.vehicleName || "").toLowerCase()
                              );
                        const plates = parseVehicleMeta(matchedVeh?.priceSettings).plateNumbers;
                        return (
                          <div className="space-y-1.5">
                            {plates.length > 0 && (
                              <select
                                value={plates.includes(form.policeNumber) ? form.policeNumber : ""}
                                onChange={(e) => {
                                  if (e.target.value) {
                                    setForm((p) => ({
                                      ...p,
                                      policeNumber: e.target.value,
                                    }));
                                  }
                                }}
                                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-[13.5px] font-mono focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500"
                              >
                                <option value="">-- Pilih Plat ({plates.length} unit) --</option>
                                {plates.map((plate, idx) => (
                                  <option key={`${plate}-${idx}`} value={plate}>
                                    {plate}
                                  </option>
                                ))}
                              </select>
                            )}
                            <input
                              type="text"
                              value={form.policeNumber}
                              onChange={(e) =>
                                setForm((p) => ({
                                  ...p,
                                  policeNumber: e.target.value.toUpperCase(),
                                }))
                              }
                              placeholder="DK 1234 AB"
                              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-[13.5px] font-mono uppercase focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500"
                            />
                          </div>
                        );
                      })()}
                    </label>

                    {/* Start Date: BEBAS (bisa tanggal lampau) */}
                    <label className="flex flex-col gap-1">
                      <span className="text-[12px] font-semibold text-slate-600">
                        Tanggal Mulai (Bebas)
                      </span>
                      <input
                        type="date"
                        value={form.startDate}
                        onChange={(e) =>
                          updateFormWithFinancials({ startDate: e.target.value })
                        }
                        className="rounded-lg border border-slate-300 px-3 py-2 text-[13.5px] focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500"
                      />
                    </label>

                    <label className="flex flex-col gap-1">
                      <span className="text-[12px] font-semibold text-slate-600">
                        Jam Mulai
                      </span>
                      <input
                        type="time"
                        value={form.startTime}
                        onChange={(e) =>
                          updateFormWithFinancials({ startTime: e.target.value })
                        }
                        className="rounded-lg border border-slate-300 px-3 py-2 text-[13.5px] focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500"
                      />
                    </label>

                    {/* End Date: minimal startDate */}
                    <label className="flex flex-col gap-1">
                      <span className="text-[12px] font-semibold text-slate-600">
                        Tanggal Selesai
                      </span>
                      <input
                        type="date"
                        min={form.startDate}
                        value={form.endDate}
                        onChange={(e) =>
                          updateFormWithFinancials({ endDate: e.target.value })
                        }
                        className="rounded-lg border border-slate-300 px-3 py-2 text-[13.5px] focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500"
                      />
                    </label>

                    <label className="flex flex-col gap-1">
                      <span className="text-[12px] font-semibold text-slate-600">
                        Jam Selesai
                      </span>
                      <input
                        type="time"
                        value={form.endTime}
                        onChange={(e) =>
                          updateFormWithFinancials({ endTime: e.target.value })
                        }
                        className="rounded-lg border border-slate-300 px-3 py-2 text-[13.5px] focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500"
                      />
                    </label>

                    <label className="sm:col-span-2 flex items-center gap-2.5 p-3 rounded-xl border border-slate-200 bg-slate-50/70 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(form.returned)}
                        onChange={(e) =>
                          setForm((p) => ({ ...p, returned: e.target.checked }))
                        }
                        className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                      />
                      <div>
                        <span className="text-[13px] font-semibold text-slate-800 block">
                          Unit Sudah Dikembalikan
                        </span>
                        <span className="text-[11.5px] text-slate-500">
                          Centang jika mobil sudah diterima kembali agar tidak muncul sebagai keterlambatan dan kalender kembali terbuka.
                        </span>
                      </div>
                    </label>

                    <label className="sm:col-span-2 flex flex-col gap-1 pt-2 border-t border-slate-100">
                      <span className="text-[12px] font-semibold text-slate-600">
                        Lokasi Pengantaran Mobil (Info Runner)
                      </span>
                      <input
                        type="text"
                        value={form.deliveryLocation || ""}
                        onChange={(e) =>
                          setForm((p) => ({ ...p, deliveryLocation: e.target.value }))
                        }
                        placeholder="Misal: Bandara Ngurah Rai / Nama Hotel & Alamat antar"
                        className="rounded-lg border border-slate-300 px-3 py-2 text-[13.5px] focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500"
                      />
                    </label>

                    <div className="sm:col-span-2 flex flex-col gap-1">
                      <span className="text-[12px] font-semibold text-slate-600">
                        Link Google Maps Pengantaran
                      </span>
                      <div className="flex items-center gap-2">
                        <input
                          type="url"
                          value={form.mapsUrl || ""}
                          onChange={(e) =>
                            setForm((p) => ({ ...p, mapsUrl: e.target.value }))
                          }
                          placeholder="https://maps.app.goo.gl/..."
                          className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-[13px] focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500"
                        />
                        {form.mapsUrl && (
                          <a
                            href={form.mapsUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 px-3 py-2 rounded-lg bg-orange-50 border border-orange-200 text-[#C2410C] text-[12px] font-semibold hover:bg-orange-100 shrink-0"
                          >
                            <ExternalLink size={13} />
                            Buka Maps
                          </a>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* 3. Kalkulasi Keuangan */}
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
                  <h2 className="text-[15px] font-bold text-slate-800">
                    3. Rincian Biaya &amp; Pembayaran
                  </h2>
                  <span className="text-[12.5px] font-semibold px-3 py-1 rounded-full bg-orange-50 text-orange-700">
                    Durasi: {form.durationDays} Hari
                    {form.durationHours > 0
                      ? ` (Sisa ${form.durationHours} jam dibulatkan +1 hari)`
                      : ""}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                  <div className="flex flex-col gap-1">
                    <span className="text-[12px] font-semibold text-slate-600">
                      Harga / Hari (Rp)
                    </span>
                    <CurrencyInput
                      value={form.dailyRate || 0}
                      onChange={(val) => updateFormWithFinancials({ dailyRate: val })}
                      placeholder="350.000"
                    />
                  </div>

                  <div className="flex flex-col gap-1">
                    <span className="text-[12px] font-semibold text-slate-600">
                      Biaya Tambahan / Ongkir (Rp)
                    </span>
                    <CurrencyInput
                      value={form.additionalCharge || 0}
                      onChange={(val) => updateFormWithFinancials({ additionalCharge: val })}
                      placeholder="0"
                    />
                  </div>

                  <div className="flex flex-col gap-1">
                    <span className="text-[12px] font-semibold text-rose-700">
                      Denda Keterlambatan (Rp)
                    </span>
                    <CurrencyInput
                      value={form.lateFee || 0}
                      onChange={(val) => updateFormWithFinancials({ lateFee: val })}
                      placeholder="0"
                      className="border-rose-200 focus:border-rose-500"
                    />
                    {form.lateNote && (
                      <span className="text-[11px] text-rose-600">{form.lateNote}</span>
                    )}
                  </div>

                  <div className="flex flex-col gap-1">
                    <span className="text-[12px] font-semibold text-slate-600">
                      Diskon (Rp)
                    </span>
                    <CurrencyInput
                      value={form.discount || 0}
                      onChange={(val) => updateFormWithFinancials({ discount: val })}
                      placeholder="0"
                    />
                  </div>

                  <div className="flex flex-col gap-1">
                    <span className="text-[12px] font-semibold text-slate-600">
                      Deposit Jaminan (Rp)
                    </span>
                    <CurrencyInput
                      value={form.deposit || 0}
                      onChange={(val) => updateFormWithFinancials({ deposit: val })}
                      placeholder="0"
                    />
                  </div>

                  <div className="flex flex-col gap-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[12px] font-semibold text-slate-600">
                        Dibayar Sekarang (Rp)
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          updateFormWithFinancials({
                            amountPaidNow: form.totalPayment,
                          })
                        }
                        className="text-[11px] font-semibold text-emerald-700 hover:text-emerald-800 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded cursor-pointer"
                      >
                        Lunas
                      </button>
                    </div>
                    <CurrencyInput
                      value={form.amountPaidNow || 0}
                      onChange={(val) => updateFormWithFinancials({ amountPaidNow: val })}
                      placeholder="0"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 pt-2">
                  <div className="rounded-xl bg-slate-50 border border-slate-200 p-3">
                    <p className="text-[11px] text-slate-500">Subtotal Sewa</p>
                    <p className="text-[15px] font-bold text-slate-800 tabular-nums">
                      {formatIDR(form.totalCharge)}
                    </p>
                  </div>
                  <div className="rounded-xl bg-slate-50 border border-slate-200 p-3">
                    <p className="text-[11px] text-slate-500">Total Sewa</p>
                    <p className="text-[15px] font-bold text-slate-800 tabular-nums">
                      {formatIDR(form.totalRental)}
                    </p>
                  </div>
                  <div className="rounded-xl bg-orange-50 border border-orange-200 p-3">
                    <p className="text-[11px] text-orange-700">
                      Total Pembayaran (+ Deposit)
                    </p>
                    <p className="text-[15px] font-bold text-[#C2410C] tabular-nums">
                      {formatIDR(form.totalPayment)}
                    </p>
                  </div>
                  <div className="rounded-xl bg-slate-900 text-white p-3">
                    <p className="text-[11px] text-slate-300">Sisa Tagihan</p>
                    <p className="text-[15px] font-bold text-amber-400 tabular-nums">
                      {formatIDR(form.balanceDue)}
                    </p>
                  </div>
                </div>
              </div>

              {/* 4. Kondisi Kendaraan, BBM & Checklist */}
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-5">
                <h2 className="text-[15px] font-bold text-slate-800 border-b border-slate-100 pb-2.5">
                  4. Kondisi Kendaraan, BBM/Baterai &amp; Kelengkapan
                </h2>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                  <div className="lg:col-span-6">
                    <FuelIndicator
                      vehicleType={form.vehicleType}
                      fuelLevel={form.fuelLevel}
                      onTypeChange={(vehicleType) =>
                        setForm((p) => ({ ...p, vehicleType }))
                      }
                      onLevelChange={(fuelLevel) =>
                        setForm((p) => ({ ...p, fuelLevel }))
                      }
                    />
                  </div>

                  <div className="lg:col-span-6 rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
                    <p className="text-[13px] font-semibold text-slate-700">
                      Checklist Kelengkapan
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {form.checklist.map((item) => (
                        <label
                          key={item.id}
                          className="flex items-center gap-2.5 rounded-lg bg-white border border-slate-200 px-3 py-2 text-[13px] text-slate-700 cursor-pointer hover:border-orange-300"
                        >
                          <input
                            type="checkbox"
                            checked={item.checked}
                            onChange={(e) =>
                              setForm((p) => ({
                                ...p,
                                checklist: p.checklist.map((c) =>
                                  c.id === item.id
                                    ? { ...c, checked: e.target.checked }
                                    : c
                                ),
                              }))
                            }
                            className="w-4 h-4 accent-[#EA580C] cursor-pointer"
                          />
                          <span>{item.label}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                </div>

                <VehicleConditionDiagram
                  markers={form.damageMarkers}
                  onChange={(damageMarkers) =>
                    setForm((p) => ({ ...p, damageMarkers }))
                  }
                />

                {/* Peraturan / Rental Agreement */}
                <div className="rounded-xl border border-orange-200 bg-orange-50/50 p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-[13px] font-bold text-slate-800 uppercase tracking-wide">
                      Peraturan &amp; Ketentuan Sewa (Rental Agreement)
                    </h3>
                    <div className="flex items-center gap-2">
                      {editingRules && (
                        <button
                          type="button"
                          onClick={() =>
                            setForm((p) => ({
                              ...p,
                              rentalRules: [...DEFAULT_RENTAL_RULES],
                            }))
                          }
                          className="text-[11.5px] font-semibold text-slate-600 hover:text-slate-900 underline cursor-pointer"
                        >
                          Reset Default
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setEditingRules((v) => !v)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-orange-200 text-[#C2410C] text-[12px] font-semibold hover:bg-orange-100 transition-colors cursor-pointer"
                      >
                        <Edit3 size={12} />
                        <span>{editingRules ? "Selesai Edit" : "Edit Peraturan"}</span>
                      </button>
                    </div>
                  </div>

                  {editingRules ? (
                    <div className="space-y-2">
                      {(form.rentalRules && form.rentalRules.length > 0
                        ? form.rentalRules
                        : DEFAULT_RENTAL_RULES
                      ).map((rule, idx) => (
                        <div key={idx} className="flex items-start gap-2">
                          <span className="text-[12px] font-bold text-slate-500 pt-2 w-5 shrink-0">
                            {idx + 1}.
                          </span>
                          <input
                            type="text"
                            value={rule}
                            onChange={(e) => {
                              const current = [
                                ...(form.rentalRules && form.rentalRules.length > 0
                                  ? form.rentalRules
                                  : DEFAULT_RENTAL_RULES),
                              ];
                              current[idx] = e.target.value;
                              setForm((p) => ({ ...p, rentalRules: current }));
                            }}
                            className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-[12.5px] text-slate-700 focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              const current = (
                                form.rentalRules && form.rentalRules.length > 0
                                  ? form.rentalRules
                                  : DEFAULT_RENTAL_RULES
                              ).filter((_, i) => i !== idx);
                              setForm((p) => ({ ...p, rentalRules: current }));
                            }}
                            className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 cursor-pointer shrink-0"
                            title="Hapus poin"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      ))}

                      <button
                        type="button"
                        onClick={() => {
                          const current = [
                            ...(form.rentalRules && form.rentalRules.length > 0
                              ? form.rentalRules
                              : DEFAULT_RENTAL_RULES),
                            "",
                          ];
                          setForm((p) => ({ ...p, rentalRules: current }));
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#C2410C] text-white text-[12px] font-semibold hover:bg-[#9A3412] transition-colors cursor-pointer"
                      >
                        <PlusCircle size={13} />
                        <span>Tambah Poin Peraturan</span>
                      </button>
                    </div>
                  ) : (
                    <ol className="list-decimal list-inside space-y-1 text-[12.5px] text-slate-600 leading-relaxed">
                      {(form.rentalRules && form.rentalRules.length > 0
                        ? form.rentalRules
                        : DEFAULT_RENTAL_RULES
                      )
                        .filter((r) => r.trim().length > 0)
                        .map((rule, idx) => (
                          <li key={idx}>{rule}</li>
                        ))}
                    </ol>
                  )}
                </div>
              </div>

              {/* 5. Foto & Tanda Tangan */}
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-5">
                <h2 className="text-[15px] font-bold text-slate-800 border-b border-slate-100 pb-2.5">
                  5. Dokumentasi Foto &amp; Tanda Tangan Digital
                </h2>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  {/* KTP Photos */}
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[13px] font-semibold text-slate-700">
                        Foto KTP / Identitas (Maks. 2)
                      </span>
                      {(form.ktpPhotos?.length ?? 0) < 2 && (
                        <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-orange-50 text-[#C2410C] text-[12px] font-semibold hover:bg-orange-100 cursor-pointer">
                          <ImagePlus size={14} />
                          Upload Foto
                          <input
                            type="file"
                            accept="image/*"
                            multiple
                            className="hidden"
                            onChange={(e) =>
                              handlePhotoUpload("ktpPhotos", e.target.files)
                            }
                          />
                        </label>
                      )}
                    </div>
                    <div className="grid grid-cols-2 gap-2.5">
                      {(form.ktpPhotos ?? []).map((src, idx) => (
                        <div
                          key={idx}
                          className="relative rounded-xl overflow-hidden border border-slate-200 h-28"
                        >
                          <img
                            src={src}
                            alt={`KTP ${idx + 1}`}
                            className="w-full h-full object-cover"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              setForm((p) => ({
                                ...p,
                                ktpPhotos: p.ktpPhotos.filter((_, i) => i !== idx),
                              }))
                            }
                            className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-black/70 text-white flex items-center justify-center hover:bg-rose-600 cursor-pointer"
                          >
                            <X size={13} />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Car Photos */}
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[13px] font-semibold text-slate-700">
                        Foto Kondisi Mobil (Maks. 5)
                      </span>
                      {(form.carPhotos?.length ?? 0) < 5 && (
                        <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-orange-50 text-[#C2410C] text-[12px] font-semibold hover:bg-orange-100 cursor-pointer">
                          <ImagePlus size={14} />
                          Upload Foto
                          <input
                            type="file"
                            accept="image/*"
                            multiple
                            className="hidden"
                            onChange={(e) =>
                              handlePhotoUpload("carPhotos", e.target.files)
                            }
                          />
                        </label>
                      )}
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                      {(form.carPhotos ?? []).map((src, idx) => (
                        <div
                          key={idx}
                          className="relative rounded-xl overflow-hidden border border-slate-200 h-28"
                        >
                          <img
                            src={src}
                            alt={`Mobil ${idx + 1}`}
                            className="w-full h-full object-cover"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              setForm((p) => ({
                                ...p,
                                carPhotos: p.carPhotos.filter((_, i) => i !== idx),
                              }))
                            }
                            className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-black/70 text-white flex items-center justify-center hover:bg-rose-600 cursor-pointer"
                          >
                            <X size={13} />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-5 pt-2">
                  <SignaturePad
                    label="Tanda Tangan Pihak Rental (Desaka)"
                    value={form.signatureRental}
                    onChange={(signatureRental) =>
                      setForm((p) => ({ ...p, signatureRental }))
                    }
                  />
                  <SignaturePad
                    label="Tanda Tangan Penyewa (Customer)"
                    value={form.signatureRenter}
                    onChange={(signatureRenter) =>
                      setForm((p) => ({ ...p, signatureRenter }))
                    }
                  />
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex flex-wrap items-center justify-end gap-3">
                <button
                  type="button"
                  disabled={saving}
                  onClick={handleShareWhatsApp}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl border border-emerald-600 bg-emerald-50 text-emerald-700 text-[13.5px] font-semibold hover:bg-emerald-100 disabled:opacity-50 transition-colors cursor-pointer"
                >
                  <MessageCircle size={16} />
                  Bagikan Link TTD ke WhatsApp
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-[#C2410C] text-white text-[13.5px] font-semibold hover:bg-[#EA580C] disabled:opacity-50 shadow-sm transition-colors cursor-pointer"
                >
                  <Save size={16} />
                  {saving ? "Menyimpan..." : "Simpan & Buat Invoice"}
                </button>
              </div>
            </>
          )}
        </form>
      )}

      {/* TAB 2: BELUM DIPROSES (INVOICE KENDARAAN) */}
      {activeTab === "pending" && (
        <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
          <div className="p-4 sm:p-5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-[15px] font-bold text-slate-800">
                Invoice Kendaraan Belum Diproses Agreement
              </h2>
              <p className="text-[12.5px] text-slate-500 mt-0.5">
                Daftar invoice sewa kendaraan yang belum dibuatkan perjanjian sewanya. Klik &ldquo;Proses Agreement&rdquo; untuk menyinkronkan data otomatis.
              </p>
            </div>
            <div className="relative min-w-[240px] max-w-sm w-full sm:w-auto">
              <Search
                size={16}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <input
                type="text"
                value={pendingSearch}
                onChange={(e) => setPendingSearch(e.target.value)}
                placeholder="Cari no. invoice, customer, atau kendaraan..."
                className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-300 text-[13px] focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500"
              />
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11.5px] font-semibold text-slate-500 uppercase tracking-wider">
                  <th className="py-3 px-4">No. Invoice</th>
                  <th className="py-3 px-4">Customer</th>
                  <th className="py-3 px-4">Kendaraan</th>
                  <th className="py-3 px-4">Total</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-[13px]">
                {loadingPending ? (
                  <tr>
                    <td colSpan={6} className="py-10 text-center text-slate-400">
                      Memuat daftar invoice kendaraan...
                    </td>
                  </tr>
                ) : (
                  (() => {
                    const q = pendingSearch.trim().toLowerCase();
                    const filtered = pendingList.filter((inv) =>
                      !q
                        ? true
                        : [
                            inv.invoiceNumber,
                            inv.customerName,
                            inv.customerPhone,
                            inv.vehicleItem?.name,
                          ]
                            .filter(Boolean)
                            .some((v) => String(v).toLowerCase().includes(q))
                    );
                    if (filtered.length === 0) {
                      return (
                        <tr>
                          <td colSpan={6} className="py-10 text-center text-slate-400">
                            Semua invoice kendaraan sudah diproses menjadi agreement.
                          </td>
                        </tr>
                      );
                    }
                    return filtered.map((inv) => (
                      <tr key={inv.id} className="hover:bg-slate-50/70">
                        <td className="py-3.5 px-4 font-mono text-[12.5px] font-semibold text-slate-700">
                          {inv.invoiceNumber}
                          <div className="text-[11px] font-sans font-normal text-slate-400">
                            {inv.invoiceDate || "-"}
                          </div>
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="font-semibold text-slate-800">
                            {inv.customerName || "-"}
                          </div>
                          <div className="text-[12px] text-slate-500">
                            {inv.customerPhone || inv.customerEmail || "-"}
                          </div>
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="font-medium text-slate-800">
                            {inv.vehicleItem?.name || "-"}
                          </div>
                          <div className="text-[12px] text-slate-500">
                            {inv.vehicleItem?.quantity || 1} hari &times;{" "}
                            {formatIDR(inv.vehicleItem?.price || 0)}
                          </div>
                        </td>
                        <td className="py-3.5 px-4 font-semibold text-slate-800">
                          {formatIDR(inv.grandTotal || 0)}
                        </td>
                        <td className="py-3.5 px-4">
                          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-700 border border-amber-200">
                            {inv.status}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-right">
                          <button
                            type="button"
                            onClick={() => prefillFromInvoice(inv)}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#C2410C] text-white text-[12.5px] font-semibold hover:bg-[#9A3412] transition-colors cursor-pointer"
                          >
                            <span>Proses Agreement</span>
                            <ArrowRight size={14} />
                          </button>
                        </td>
                      </tr>
                    ));
                  })()
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: RIWAYAT PENYEWAAN */}
      {activeTab === "history" && (
        <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
          <div className="p-4 sm:p-5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
            <div className="relative flex-1 min-w-[240px] max-w-md">
              <Search
                size={16}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Cari nama penyewa, kendaraan, plat, atau no. invoice..."
                className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-300 text-[13px] focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500"
              />
            </div>

            <button
              type="button"
              disabled={exportingExcel}
              onClick={handleDownloadExcel}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-600 text-white text-[13px] font-semibold hover:bg-emerald-700 disabled:opacity-50 transition-colors cursor-pointer"
            >
              <FileSpreadsheet size={16} />
              {exportingExcel ? "Menyiapkan..." : "Download Excel"}
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-[13px]">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="text-left px-4 py-3 font-semibold">Invoice</th>
                  <th className="text-left px-4 py-3 font-semibold">Penyewa</th>
                  <th className="text-left px-4 py-3 font-semibold">Kendaraan</th>
                  <th className="text-left px-4 py-3 font-semibold">Jadwal</th>
                  <th className="text-right px-4 py-3 font-semibold">Total</th>
                  <th className="text-left px-4 py-3 font-semibold">Status TTD</th>
                  <th className="text-left px-4 py-3 font-semibold">Status Unit</th>
                  <th className="text-right px-4 py-3 font-semibold">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loadingHistory ? (
                  <tr>
                    <td colSpan={8} className="px-4 py-10 text-center text-slate-500">
                      Memuat riwayat penyewaan...
                    </td>
                  </tr>
                ) : historyList.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-4 py-10 text-center text-slate-500">
                      Belum ada data agreement yang tersimpan.
                    </td>
                  </tr>
                ) : (
                  historyList.map((rec) => {
                    const wa = formatWhatsAppNumber(rec.data.phone || "");
                    return (
                      <tr key={rec.id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3">
                          <p className="font-semibold text-slate-800">
                            {rec.data.invoiceNumber || rec.id}
                          </p>
                          <p className="text-[11px] text-slate-400">ID: {rec.id}</p>
                        </td>
                        <td className="px-4 py-3">
                          <p className="font-medium text-slate-800">
                            {rec.data.renterName || "-"}
                          </p>
                          {wa ? (
                            <a
                              href={`https://wa.me/${wa}`}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 text-[11.5px] text-emerald-600 hover:underline"
                            >
                              <MessageCircle size={12} />
                              {rec.data.phone}
                            </a>
                          ) : (
                            <span className="text-[11.5px] text-slate-400">-</span>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <p className="font-medium text-slate-800">
                            {rec.data.vehicleName || "-"}
                          </p>
                          <p className="text-[11.5px] text-slate-500">
                            {rec.data.policeNumber || "-"}
                          </p>
                        </td>
                        <td className="px-4 py-3 text-[12px] text-slate-600">
                          <p>{rec.data.startDate} → {rec.data.endDate}</p>
                          <p className="text-slate-400">{rec.data.durationDays} hari</p>
                        </td>
                        <td className="px-4 py-3 text-right font-semibold text-slate-800 tabular-nums">
                          {formatIDR(rec.data.totalPayment)}
                        </td>
                        <td className="px-4 py-3">{getSignatureBadge(rec.data)}</td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          {(() => {
                            const d = rec.data;
                            if (d.cancelled) {
                              return <span className="text-[11px] text-slate-400">—</span>;
                            }
                            if (d.returned) {
                              return (
                                <div className="space-y-0.5">
                                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                    Sudah Kembali
                                  </span>
                                  {(d.lateFee || 0) > 0 && (
                                    <p className="text-[11px] font-semibold text-rose-600 tabular-nums">
                                      Denda: {formatIDR(d.lateFee || 0)}
                                    </p>
                                  )}
                                </div>
                              );
                            }
                            const lateCalc = calculateLateFee(
                              d.endDate,
                              d.endTime,
                              Number(d.dailyRate) || 0
                            );
                            if (lateCalc.isOverdue) {
                              const feeToShow =
                                (d.lateFee || 0) > 0 ? d.lateFee || 0 : lateCalc.suggestedFee;
                              return (
                                <div className="space-y-0.5">
                                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-rose-50 text-rose-700 border border-rose-200">
                                    Harus Dikembalikan
                                  </span>
                                  {feeToShow > 0 && (
                                    <p className="text-[11px] font-bold text-rose-600 tabular-nums">
                                      Denda: {formatIDR(feeToShow)}
                                    </p>
                                  )}
                                  <p className="text-[10.5px] text-rose-500">
                                    Terlambat {lateCalc.lateHours} jam
                                  </p>
                                </div>
                              );
                            }
                            return (
                              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-sky-50 text-sky-700 border border-sky-200">
                                Masih Disewa
                              </span>
                            );
                          })()}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center justify-end gap-1">
                            <Link
                              href={`/invoice/${rec.id}`}
                              target="_blank"
                              title="Lihat Agreement"
                              aria-label="Lihat Agreement"
                              className="p-2 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition-colors"
                            >
                              <FileText size={14} />
                            </Link>
                            <button
                              type="button"
                              onClick={() =>
                                router.push(`/admin/agreement?edit=${rec.id}`)
                              }
                              title="Edit Agreement"
                              aria-label="Edit Agreement"
                              className="p-2 rounded-lg border border-orange-200 bg-orange-50 text-[#C2410C] hover:bg-orange-100 transition-colors cursor-pointer"
                            >
                              <Edit3 size={14} />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(rec)}
                              title="Hapus Agreement"
                              aria-label="Hapus Agreement"
                              className="p-2 rounded-lg border border-rose-200 bg-rose-50 text-rose-600 hover:bg-rose-100 transition-colors cursor-pointer"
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

          {/* Pagination */}
          <div className="px-4 py-3 border-t border-slate-200 flex items-center justify-between text-[12.5px] text-slate-500">
            <span>
              Total {historyTotal} data • Halaman {historyPage} dari {totalPages}
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={historyPage <= 1}
                onClick={() => setHistoryPage((p) => Math.max(1, p - 1))}
                className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
              >
                <ChevronLeft size={16} />
              </button>
              <button
                type="button"
                disabled={historyPage >= totalPages}
                onClick={() => setHistoryPage((p) => Math.min(totalPages, p + 1))}
                className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
              >
                <ChevronRight size={16} />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Sukses Simpan */}
      {successModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center shrink-0">
                <CheckCircle2 size={24} />
              </div>
              <div>
                <h3 className="text-[16px] font-bold text-slate-900">
                  Agreement &amp; Invoice Tersimpan!
                </h3>
                <p className="text-[12.5px] text-slate-500">
                  No. Invoice: {successModal.invoiceNumber} (Ref: {successModal.id})
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setSuccessModal(null)}
                className="px-4 py-2 rounded-lg border border-slate-200 text-slate-600 text-[13px] font-medium hover:bg-slate-50 cursor-pointer"
              >
                Tutup
              </button>
              <Link
                href={`/invoice/${successModal.id}`}
                target="_blank"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#C2410C] text-white text-[13px] font-semibold hover:bg-[#EA580C]"
              >
                <ExternalLink size={14} />
                Buka Halaman Invoice
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* Modal Konfirmasi Hapus */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl space-y-4">
            <h3 className="text-[16px] font-bold text-slate-900">
              Hapus Agreement?
            </h3>
            <p className="text-[13px] text-slate-600">
              Yakin ingin menghapus agreement{" "}
              <strong>{deleteTarget.data.invoiceNumber || deleteTarget.id}</strong>{" "}
              atas nama <strong>{deleteTarget.data.renterName || "-"}</strong>?
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 rounded-lg border border-slate-200 text-slate-600 text-[13px] font-medium hover:bg-slate-50 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={handleDeleteConfirm}
                className="px-4 py-2 rounded-lg bg-rose-600 text-white text-[13px] font-semibold hover:bg-rose-700 disabled:opacity-50 cursor-pointer"
              >
                {deleting ? "Menghapus..." : "Ya, Hapus"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
