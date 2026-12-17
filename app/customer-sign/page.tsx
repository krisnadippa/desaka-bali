"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import {
  Check,
  CheckCircle2,
  ExternalLink,
  ShieldCheck,
  X,
} from "lucide-react";
import {
  DEFAULT_RENTAL_RULES,
  formatIDR,
  RentalFormData,
} from "@/lib/rental-agreement";
import FuelIndicator from "@/components/admin/agreement/FuelIndicator";
import VehicleConditionDiagram from "@/components/admin/agreement/VehicleConditionDiagram";
import SignaturePad from "@/components/admin/agreement/SignaturePad";

function CustomerSignContent() {
  const searchParams = useSearchParams();
  const refId = searchParams.get("ref") || searchParams.get("id") || "";

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [form, setForm] = useState<RentalFormData | null>(null);
  const [signatureRenter, setSignatureRenter] = useState("");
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
        if (!res.ok) throw new Error("Data perjanjian sewa tidak ditemukan.");
        return res.json();
      })
      .then((json) => {
        setForm(json.data);
        setSignatureRenter(json.data?.signatureRenter || "");
      })
      .catch((err) => setError(err.message || "Gagal memuat data kontrak."))
      .finally(() => setLoading(false));
  }, [refId]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form) return;
    if (!signatureRenter) {
      alert("Mohon bubuhkan tanda tangan Anda terlebih dahulu.");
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
            customerSignOnly: true,
            data: { signatureRenter },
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
      <div className="min-h-screen bg-[#FAF9F6] flex items-center justify-center p-6">
        <div className="text-sm text-slate-500">Memuat dokumen perjanjian sewa...</div>
      </div>
    );
  }

  if (error || !form) {
    return (
      <div className="min-h-screen bg-[#FAF9F6] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white rounded-2xl border border-slate-200 p-6 text-center space-y-3 shadow-sm">
          <p className="text-base font-bold text-rose-600">Link Tidak Valid</p>
          <p className="text-sm text-slate-600">{error}</p>
        </div>
      </div>
    );
  }

  if (submitted) {
    return (
      <div className="min-h-screen bg-[#FAF9F6] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white rounded-2xl border border-emerald-200 p-7 text-center space-y-4 shadow-sm">
          <div className="w-14 h-14 mx-auto rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center">
            <CheckCircle2 size={30} />
          </div>
          <h1 className="text-xl font-bold text-slate-900">
            Tanda Tangan Berhasil Disimpan!
          </h1>
          <p className="text-sm text-slate-600">
            Terima kasih, <strong>{form.renterName}</strong>. Perjanjian sewa{" "}
            <strong>{form.invoiceNumber}</strong> telah tercatat di sistem Desaka.
          </p>
          <Link
            href={`/invoice/${refId}`}
            className="inline-flex items-center justify-center gap-2 w-full py-2.5 px-4 rounded-xl bg-[#C2410C] text-white text-sm font-semibold hover:bg-[#EA580C] transition-colors"
          >
            <ExternalLink size={16} />
            Lihat &amp; Cetak Invoice
          </Link>
        </div>
      </div>
    );
  }

  const rules =
    form.rentalRules && form.rentalRules.length > 0
      ? form.rentalRules.filter((r) => r.trim().length > 0)
      : DEFAULT_RENTAL_RULES;

  return (
    <div className="min-h-screen bg-[#FAF9F6] py-8 px-4">
      <div className="max-w-3xl mx-auto space-y-6">
        {/* Header */}
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <img
              src="/images/logodesaka.png"
              alt="Desaka"
              className="w-11 h-11 rounded-lg object-contain shrink-0"
            />
            <div>
              <h1 className="text-xl font-bold text-slate-900">
                Perjanjian Sewa &amp; Tanda Tangan Digital
              </h1>
              <p className="text-xs text-slate-500 mt-0.5">
                Desaka Bali • {form.invoiceNumber} • Ref: {refId}
              </p>
            </div>
          </div>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-orange-50 text-[#C2410C] border border-orange-200">
            <ShieldCheck size={14} />
            Review &amp; Tanda Tangan
          </span>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* 1. Data Penyewa & Kendaraan (Read-Only) */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
            <h2 className="text-sm font-bold text-slate-800 border-b border-slate-100 pb-2">
              1. Ringkasan Penyewa &amp; Kendaraan
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
              <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3">
                <span className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold">
                  Nama Penyewa
                </span>
                <p className="font-semibold text-slate-800 mt-0.5">
                  {form.renterName || "-"}
                </p>
              </div>
              <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3">
                <span className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold">
                  Identitas ({form.idType || "KTP"})
                </span>
                <p className="font-semibold text-slate-800 mt-0.5">
                  {form.idNumber || "-"}
                </p>
              </div>
              <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3">
                <span className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold">
                  No. Telepon / WhatsApp
                </span>
                <p className="font-semibold text-slate-800 mt-0.5">
                  {form.phone || "-"}
                </p>
              </div>
              <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3">
                <span className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold">
                  Lokasi Pengantaran Mobil
                </span>
                <p className="font-semibold text-slate-800 mt-0.5">
                  {form.deliveryLocation || form.address || "-"}
                </p>
                {form.mapsUrl && (
                  <a
                    href={form.mapsUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#C2410C] hover:underline mt-1"
                  >
                    <ExternalLink size={12} />
                    Buka Lokasi di Google Maps
                  </a>
                )}
              </div>
              <div className="sm:col-span-2 rounded-xl bg-orange-50/60 border border-orange-200/80 p-3">
                <span className="text-[11px] uppercase tracking-wider text-orange-700 font-semibold">
                  Kendaraan &amp; Plat Nomor ({form.durationDays} hari)
                </span>
                <p className="font-bold text-slate-900 mt-0.5">
                  {form.vehicleName}{" "}
                  {form.policeNumber ? `(${form.policeNumber})` : ""}
                </p>
              </div>
              <div className="rounded-xl bg-emerald-50/60 border border-emerald-200/80 p-3">
                <span className="text-[11px] uppercase tracking-wider text-emerald-700 font-semibold">
                  Pengantaran Mobil
                </span>
                <p className="font-semibold text-slate-900 mt-0.5">
                  {form.startDate} • Jam {form.startTime}
                </p>
              </div>
              <div className="rounded-xl bg-amber-50/60 border border-amber-200/80 p-3">
                <span className="text-[11px] uppercase tracking-wider text-amber-800 font-semibold">
                  Pengembalian Mobil
                </span>
                <p className="font-semibold text-slate-900 mt-0.5">
                  {form.endDate} • Jam {form.endTime}
                </p>
              </div>
            </div>
          </div>

          {/* 2. Rincian Biaya (Read-Only) */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3">
            <h2 className="text-sm font-bold text-slate-800 border-b border-slate-100 pb-2">
              2. Rincian Biaya Sewa
            </h2>
            <div className="space-y-1.5 text-sm">
              <div className="flex justify-between">
                <span className="text-slate-600">
                  Tarif Sewa ({form.durationDays} hari × {formatIDR(form.dailyRate)})
                </span>
                <span className="font-medium tabular-nums">
                  {formatIDR(form.totalCharge)}
                </span>
              </div>
              {form.additionalCharge > 0 && (
                <div className="flex justify-between">
                  <span className="text-slate-600">Biaya Tambahan</span>
                  <span className="font-medium tabular-nums">
                    {formatIDR(form.additionalCharge)}
                  </span>
                </div>
              )}
              {form.discount > 0 && (
                <div className="flex justify-between text-emerald-700">
                  <span>Diskon</span>
                  <span className="font-medium tabular-nums">
                    - {formatIDR(form.discount)}
                  </span>
                </div>
              )}
              {form.deposit > 0 && (
                <div className="flex justify-between">
                  <span className="text-slate-600">Deposit</span>
                  <span className="font-medium tabular-nums">
                    {formatIDR(form.deposit)}
                  </span>
                </div>
              )}
              <div className="flex justify-between font-bold text-slate-900 pt-2 border-t border-slate-100">
                <span>Total Pembayaran</span>
                <span className="text-[#C2410C] tabular-nums">
                  {formatIDR(form.totalPayment)}
                </span>
              </div>
              <div className="flex justify-between text-emerald-700">
                <span>Sudah Dibayar</span>
                <span className="font-semibold tabular-nums">
                  {formatIDR(form.amountPaidNow)}
                </span>
              </div>
              <div className="flex justify-between font-bold text-slate-900">
                <span>Sisa Tagihan</span>
                <span className="tabular-nums">{formatIDR(form.balanceDue)}</span>
              </div>
            </div>
          </div>

          {/* 3. Indikator BBM/Baterai, Kelengkapan & Kondisi Mobil (Read-Only) */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-5">
            <h2 className="text-sm font-bold text-slate-800 border-b border-slate-100 pb-2">
              3. Kondisi Kendaraan, BBM/Baterai &amp; Kelengkapan
            </h2>

            <FuelIndicator
              vehicleType={form.vehicleType || "petrol"}
              fuelLevel={form.fuelLevel ?? 100}
              readOnly
            />

            <div className="space-y-2">
              <p className="text-xs font-semibold text-slate-700 uppercase tracking-wider">
                Checklist Kelengkapan Kendaraan
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {(form.checklist ?? []).map((item) => (
                  <div
                    key={item.id}
                    className={`flex items-center justify-between px-3 py-2 rounded-xl border text-xs font-medium ${
                      item.checked
                        ? "bg-emerald-50/70 border-emerald-200 text-emerald-800"
                        : "bg-slate-50 border-slate-200 text-slate-500"
                    }`}
                  >
                    <span>{item.label}</span>
                    <span className="inline-flex items-center gap-1 font-bold">
                      {item.checked ? (
                        <>
                          <Check size={13} /> Ada
                        </>
                      ) : (
                        <>
                          <X size={13} /> Tidak
                        </>
                      )}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <VehicleConditionDiagram markers={form.damageMarkers ?? []} readOnly />

            {/* Dokumentasi Foto (Read-Only jika sudah diunggah Admin) */}
            {((form.ktpPhotos?.length ?? 0) > 0 ||
              (form.carPhotos?.length ?? 0) > 0) && (
              <div className="space-y-3 pt-2 border-t border-slate-100">
                <p className="text-xs font-semibold text-slate-700 uppercase tracking-wider">
                  Dokumentasi Foto Serah Terima
                </p>
                {(form.ktpPhotos?.length ?? 0) > 0 && (
                  <div className="space-y-1.5">
                    <span className="text-xs font-medium text-slate-500">
                      Foto Identitas (KTP)
                    </span>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                      {form.ktpPhotos.map((src, i) => (
                        <div
                          key={i}
                          className="h-24 rounded-lg overflow-hidden border border-slate-200"
                        >
                          <img
                            src={src}
                            alt={`KTP ${i + 1}`}
                            className="w-full h-full object-cover"
                          />
                        </div>
                      ))}
                    </div>
                  </div>
                )}
                {(form.carPhotos?.length ?? 0) > 0 && (
                  <div className="space-y-1.5">
                    <span className="text-xs font-medium text-slate-500">
                      Foto Kondisi Kendaraan
                    </span>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                      {form.carPhotos.map((src, i) => (
                        <div
                          key={i}
                          className="h-24 rounded-lg overflow-hidden border border-slate-200"
                        >
                          <img
                            src={src}
                            alt={`Mobil ${i + 1}`}
                            className="w-full h-full object-cover"
                          />
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* 4. Syarat & Ketentuan + Tanda Tangan Penyewa */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
            <div className="rounded-xl bg-orange-50/60 border border-orange-200 p-4 text-xs text-slate-700 space-y-1.5">
              <p className="font-bold text-slate-900 text-[13px]">
                Peraturan &amp; Ketentuan Sewa (Rental Agreement):
              </p>
              {rules.map((rule, idx) => (
                <p key={idx} className="leading-relaxed">
                  {idx + 1}. {rule}
                </p>
              ))}
            </div>

            <SignaturePad
              label="Tanda Tangan Penyewa *"
              value={signatureRenter}
              onChange={setSignatureRenter}
            />

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3.5 px-5 rounded-xl bg-[#C2410C] text-white text-sm font-bold hover:bg-[#EA580C] disabled:opacity-50 transition-colors cursor-pointer shadow-sm"
            >
              {submitting ? "Menyimpan Tanda Tangan..." : "Setujui & Kirim Tanda Tangan"}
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
        <div className="min-h-screen bg-[#FAF9F6] flex items-center justify-center p-6 text-sm text-slate-500">
          Memuat halaman tanda tangan...
        </div>
      }
    >
      <CustomerSignContent />
    </Suspense>
  );
}
