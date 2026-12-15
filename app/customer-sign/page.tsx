"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import {
  CheckCircle2,
  ExternalLink,
  ImagePlus,
  ShieldCheck,
  X,
} from "lucide-react";
import {
  compressImageToBase64,
  formatIDR,
  RentalFormData,
} from "@/lib/rental-agreement";
import VehicleConditionDiagram from "@/components/admin/agreement/VehicleConditionDiagram";
import SignaturePad from "@/components/admin/agreement/SignaturePad";

function CustomerSignContent() {
  const searchParams = useSearchParams();
  const refId = searchParams.get("ref") || searchParams.get("id") || "";

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [originalData, setOriginalData] = useState<RentalFormData | null>(null);
  const [form, setForm] = useState<RentalFormData | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    if (!refId) {
      setError("Link tanda tangan tidak valid (parameter ref tidak ditemukan).");
      setLoading(false);
      return;
    }

    fetch(`/api/sign-data?id=${encodeURIComponent(refId)}`)
      .then(async (res) => {
        const json = await res.json();
        if (!res.ok || !json?.data) {
          throw new Error(json?.error || "Data kontrak tidak ditemukan.");
        }
        setOriginalData(json.data);
        setForm(json.data);
      })
      .catch((err) => setError(err.message || "Gagal memuat data kontrak."))
      .finally(() => setLoading(false));
  }, [refId]);

  const handlePhotoUpload = async (
    category: "ktpPhotos" | "carPhotos",
    files: FileList | null
  ) => {
    if (!files || !form) return;
    const current = form[category] ?? [];
    const remaining = 2 - current.length;
    if (remaining <= 0) return;

    const selected = Array.from(files).slice(0, remaining);
    const compressed = await Promise.all(
      selected.map((f) => compressImageToBase64(f))
    );
    setForm((prev) =>
      prev
        ? {
            ...prev,
            [category]: [...(prev[category] ?? []), ...compressed].slice(0, 2),
          }
        : prev
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form) return;
    if (!form.signatureRenter) {
      alert("Silakan isi tanda tangan penyewa terlebih dahulu.");
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch(
        `/api/sign-data?id=${encodeURIComponent(refId)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            data: {
              renterName: form.renterName,
              idType: form.idType,
              idNumber: form.idNumber,
              phone: form.phone,
              email: form.email,
              address: form.address,
              damageMarkers: form.damageMarkers,
              ktpPhotos: form.ktpPhotos,
              carPhotos: form.carPhotos,
              signatureRenter: form.signatureRenter,
            },
          }),
        }
      );
      if (!res.ok) {
        const j = await res.json();
        throw new Error(j?.error || "Gagal mengirim tanda tangan.");
      }
      setSubmitted(true);
    } catch (err: any) {
      alert(err.message || "Terjadi kesalahan saat menyimpan tanda tangan.");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#FAF9F6] flex items-center justify-center p-6 text-slate-500 text-sm">
        Memuat perjanjian sewa...
      </div>
    );
  }

  if (error || !form || !originalData) {
    return (
      <div className="min-h-screen bg-[#FAF9F6] flex items-center justify-center p-6">
        <div className="bg-white rounded-2xl border border-slate-200 p-8 max-w-md w-full text-center space-y-3 shadow-sm">
          <h1 className="text-lg font-bold text-slate-900">Kontrak Tidak Ditemukan</h1>
          <p className="text-sm text-slate-500">{error}</p>
        </div>
      </div>
    );
  }

  if (submitted) {
    return (
      <div className="min-h-screen bg-[#FAF9F6] flex items-center justify-center p-6">
        <div className="bg-white rounded-2xl border border-slate-200 p-8 max-w-md w-full text-center space-y-4 shadow-sm">
          <div className="w-14 h-14 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto">
            <CheckCircle2 size={30} />
          </div>
          <h1 className="text-xl font-bold text-slate-900">
            Tanda Tangan Berhasil Disimpan!
          </h1>
          <p className="text-sm text-slate-600">
            Terima kasih, <strong>{form.renterName}</strong>. Perjanjian sewa{" "}
            <strong>{form.invoiceNumber}</strong> telah ditandatangani.
          </p>
          <Link
            href={`/invoice/${refId}`}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#C2410C] text-white text-sm font-semibold hover:bg-[#EA580C]"
          >
            <ExternalLink size={16} />
            Lihat / Unduh Invoice
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FAF9F6] py-6 px-4">
      <div className="max-w-3xl mx-auto space-y-5">
        {/* Header */}
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-widest text-[#EA580C]">
              DESAKA RENTAL AGREEMENT
            </p>
            <h1 className="text-xl font-bold text-slate-900">
              {form.invoiceNumber || `INV-${refId}`}
            </h1>
          </div>
          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-orange-50 text-[#C2410C] text-xs font-semibold">
            <ShieldCheck size={15} />
            Verifikasi Customer
          </span>
        </div>

        {/* Ringkasan Sewa & Biaya (Read-only) */}
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
          <h2 className="text-[15px] font-bold text-slate-800 border-b border-slate-100 pb-2">
            Ringkasan Sewa &amp; Rincian Biaya
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[13px]">
            <div className="rounded-xl bg-slate-50 p-3.5 space-y-1">
              <p className="text-slate-500">Kendaraan</p>
              <p className="font-bold text-slate-900">
                {form.vehicleName} {form.policeNumber ? `(${form.policeNumber})` : ""}
              </p>
              <p className="text-slate-500 pt-1">Jadwal Sewa</p>
              <p className="font-medium text-slate-800">
                {form.startDate} {form.startTime} → {form.endDate} {form.endTime}
              </p>
              <p className="text-xs text-slate-500">Durasi: {form.durationDays} Hari</p>
            </div>
            <div className="rounded-xl bg-orange-50/70 p-3.5 space-y-1">
              <div className="flex justify-between">
                <span className="text-slate-600">Total Sewa</span>
                <span className="font-semibold tabular-nums">{formatIDR(form.totalRental)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600">Deposit</span>
                <span className="font-semibold tabular-nums">{formatIDR(form.deposit)}</span>
              </div>
              <div className="flex justify-between border-t border-orange-200 pt-1.5 font-bold text-[#C2410C]">
                <span>Total Pembayaran</span>
                <span className="tabular-nums">{formatIDR(form.totalPayment)}</span>
              </div>
              <div className="flex justify-between text-xs text-slate-600">
                <span>Sisa Tagihan</span>
                <span className="font-semibold tabular-nums">{formatIDR(form.balanceDue)}</span>
              </div>
            </div>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          {/* Lengkapi Identitas jika masih kosong */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3.5">
            <h2 className="text-[15px] font-bold text-slate-800 border-b border-slate-100 pb-2">
              Data Identitas Penyewa
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="flex flex-col gap-1">
                <span className="text-xs font-semibold text-slate-600">Nama Penyewa</span>
                <input
                  type="text"
                  value={form.renterName}
                  disabled={Boolean(originalData.renterName?.trim())}
                  onChange={(e) => setForm({ ...form, renterName: e.target.value })}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-100"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-xs font-semibold text-slate-600">No. Identitas ({form.idType})</span>
                <input
                  type="text"
                  value={form.idNumber}
                  disabled={Boolean(originalData.idNumber?.trim())}
                  onChange={(e) => setForm({ ...form, idNumber: e.target.value })}
                  placeholder="NIK / No. Passport"
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-100"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-xs font-semibold text-slate-600">No. HP / WhatsApp</span>
                <input
                  type="text"
                  value={form.phone}
                  disabled={Boolean(originalData.phone?.trim())}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-100"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-xs font-semibold text-slate-600">Email</span>
                <input
                  type="email"
                  value={form.email}
                  disabled={Boolean(originalData.email?.trim())}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-100"
                />
              </label>
              <label className="sm:col-span-2 flex flex-col gap-1">
                <span className="text-xs font-semibold text-slate-600">Alamat / Hotel</span>
                <input
                  type="text"
                  value={form.address}
                  disabled={Boolean(originalData.address?.trim())}
                  onChange={(e) => setForm({ ...form, address: e.target.value })}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-100"
                />
              </label>
            </div>
          </div>

          {/* Kondisi Kendaraan */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3">
            <h2 className="text-[15px] font-bold text-slate-800 border-b border-slate-100 pb-2">
              Tandai Kondisi Kendaraan (Opsional)
            </h2>
            <VehicleConditionDiagram
              markers={form.damageMarkers ?? []}
              onChange={(damageMarkers) => setForm({ ...form, damageMarkers })}
            />
          </div>

          {/* Upload Foto KTP & Mobil */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-700">
                  Foto KTP / Passport (Maks. 2)
                </span>
                {(form.ktpPhotos?.length ?? 0) < 2 && (
                  <label className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-orange-50 text-[#C2410C] text-xs font-semibold cursor-pointer">
                    <ImagePlus size={13} />
                    Upload
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      className="hidden"
                      onChange={(e) => handlePhotoUpload("ktpPhotos", e.target.files)}
                    />
                  </label>
                )}
              </div>
              <div className="grid grid-cols-2 gap-2">
                {(form.ktpPhotos ?? []).map((src, i) => (
                  <div key={i} className="relative h-24 rounded-lg overflow-hidden border">
                    <img src={src} alt={`KTP ${i + 1}`} className="w-full h-full object-cover" />
                    <button
                      type="button"
                      onClick={() =>
                        setForm({
                          ...form,
                          ktpPhotos: form.ktpPhotos.filter((_, idx) => idx !== i),
                        })
                      }
                      className="absolute top-1 right-1 w-5 h-5 rounded-full bg-black/70 text-white flex items-center justify-center"
                    >
                      <X size={12} />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-700">
                  Foto Mobil (Maks. 2)
                </span>
                {(form.carPhotos?.length ?? 0) < 2 && (
                  <label className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-orange-50 text-[#C2410C] text-xs font-semibold cursor-pointer">
                    <ImagePlus size={13} />
                    Upload
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      className="hidden"
                      onChange={(e) => handlePhotoUpload("carPhotos", e.target.files)}
                    />
                  </label>
                )}
              </div>
              <div className="grid grid-cols-2 gap-2">
                {(form.carPhotos ?? []).map((src, i) => (
                  <div key={i} className="relative h-24 rounded-lg overflow-hidden border">
                    <img src={src} alt={`Mobil ${i + 1}`} className="w-full h-full object-cover" />
                    <button
                      type="button"
                      onClick={() =>
                        setForm({
                          ...form,
                          carPhotos: form.carPhotos.filter((_, idx) => idx !== i),
                        })
                      }
                      className="absolute top-1 right-1 w-5 h-5 rounded-full bg-black/70 text-white flex items-center justify-center"
                    >
                      <X size={12} />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Syarat & Ketentuan + TTD */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 text-xs text-slate-600 space-y-1">
              <p className="font-bold text-slate-800">Syarat &amp; Ketentuan Sewa:</p>
              <p>1. Kendaraan wajib dikembalikan sesuai jadwal dan level BBM/baterai yang disepakati.</p>
              <p>2. Kerusakan baru atau kehilangan kelengkapan selama masa sewa menjadi tanggung jawab penyewa.</p>
              <p>3. Dengan menandatangani, penyewa menyetujui seluruh ketentuan perjanjian sewa Desaka.</p>
            </div>

            <SignaturePad
              label="Tanda Tangan Penyewa *"
              value={form.signatureRenter}
              onChange={(signatureRenter) => setForm({ ...form, signatureRenter })}
            />

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3 rounded-xl bg-[#C2410C] text-white font-semibold text-sm hover:bg-[#EA580C] disabled:opacity-50 transition-colors cursor-pointer"
            >
              {submitting ? "Menyimpan Tanda Tangan..." : "Kirim & Tandatangani Perjanjian"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function CustomerSignPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#FAF9F6] flex items-center justify-center p-6 text-slate-500 text-sm">
          Memuat halaman...
        </div>
      }
    >
      <CustomerSignContent />
    </Suspense>
  );
}
