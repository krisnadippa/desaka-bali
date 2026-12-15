"use client";

import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { Eye, ImagePlus, Save, Sliders, X } from "lucide-react";
import {
  compressImageToBase64,
  RentalFormData,
} from "@/lib/rental-agreement";
import VehicleConditionDiagram from "@/components/admin/agreement/VehicleConditionDiagram";
import FuelIndicator from "@/components/admin/agreement/FuelIndicator";
import SignaturePad from "@/components/admin/agreement/SignaturePad";
import InvoicePreview from "@/components/admin/agreement/InvoicePreview";

export default function PublicInvoiceDetailPage() {
  const params = useParams<{ id: string }>();
  const contractId = params?.id || "";

  const [mode, setMode] = useState<"interactive" | "preview">("preview");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [form, setForm] = useState<RentalFormData | null>(null);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    if (!contractId) return;
    fetch(`/api/sign-data?id=${encodeURIComponent(contractId)}`)
      .then(async (res) => {
        const json = await res.json();
        if (!res.ok || !json?.data) {
          throw new Error(json?.error || "Invoice tidak ditemukan");
        }
        setForm(json.data);
      })
      .catch((err) => setError(err.message || "Gagal memuat invoice"))
      .finally(() => setLoading(false));
  }, [contractId]);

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

  const handleSaveInteractive = async () => {
    if (!form) return;
    setSaving(true);
    setSavedNotice(false);
    try {
      const res = await fetch(
        `/api/sign-data?id=${encodeURIComponent(contractId)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ data: form }),
        }
      );
      if (!res.ok) throw new Error("Gagal menyimpan perubahan");
      const json = await res.json();
      if (json?.data) setForm(json.data);
      setSavedNotice(true);
    } catch (err: any) {
      alert(err.message || "Gagal menyimpan perubahan");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#FAF9F6] flex items-center justify-center p-6 text-slate-500 text-sm">
        Memuat invoice...
      </div>
    );
  }

  if (error || !form) {
    return (
      <div className="min-h-screen bg-[#FAF9F6] flex items-center justify-center p-6">
        <div className="bg-white rounded-2xl border border-slate-200 p-8 max-w-md w-full text-center space-y-2 shadow-sm">
          <h1 className="text-lg font-bold text-slate-900">Invoice Tidak Ditemukan</h1>
          <p className="text-sm text-slate-500">{error}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FAF9F6] py-6 px-4 print:bg-white print:p-0">
      <div className="max-w-4xl mx-auto space-y-5">
        {/* Top Mode Switcher */}
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm flex flex-wrap items-center justify-between gap-3 print:hidden">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-widest text-[#EA580C]">
              DESAKA RENTAL INVOICE
            </p>
            <h1 className="text-[18px] font-bold text-slate-900">
              {form.invoiceNumber || `INV-${contractId}`}
            </h1>
          </div>

          <div className="inline-flex rounded-xl bg-slate-100 p-1 border border-slate-200">
            <button
              type="button"
              onClick={() => setMode("interactive")}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-[12.5px] font-semibold transition-colors cursor-pointer ${
                mode === "interactive"
                  ? "bg-[#C2410C] text-white shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <Sliders size={14} />
              Mode Interaktif
            </button>
            <button
              type="button"
              onClick={() => setMode("preview")}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-[12.5px] font-semibold transition-colors cursor-pointer ${
                mode === "preview"
                  ? "bg-[#C2410C] text-white shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <Eye size={14} />
              Mode Print / Preview
            </button>
          </div>
        </div>

        {mode === "preview" ? (
          <InvoicePreview contractId={contractId} data={form} />
        ) : (
          <div className="space-y-5">
            {savedNotice && (
              <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-sm font-medium text-emerald-700">
                Perubahan berhasil disimpan ke server.
              </div>
            )}

            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
              <h2 className="text-[15px] font-bold text-slate-800 border-b border-slate-100 pb-2">
                Kondisi Kendaraan &amp; Kelengkapan
              </h2>
              <FuelIndicator
                vehicleType={form.vehicleType}
                fuelLevel={form.fuelLevel}
                onTypeChange={(vehicleType) => setForm({ ...form, vehicleType })}
                onLevelChange={(fuelLevel) => setForm({ ...form, fuelLevel })}
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {(form.checklist ?? []).map((item) => (
                  <label
                    key={item.id}
                    className="flex items-center gap-2.5 rounded-lg bg-slate-50 border border-slate-200 px-3 py-2 text-sm text-slate-700 cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={item.checked}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          checklist: form.checklist.map((c) =>
                            c.id === item.id
                              ? { ...c, checked: e.target.checked }
                              : c
                          ),
                        })
                      }
                      className="w-4 h-4 accent-[#EA580C]"
                    />
                    <span>{item.label}</span>
                  </label>
                ))}
              </div>

              <VehicleConditionDiagram
                markers={form.damageMarkers ?? []}
                onChange={(damageMarkers) => setForm({ ...form, damageMarkers })}
              />
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-700">
                    Foto KTP / Identitas (Maks. 2)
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
                    Foto Kondisi Mobil (Maks. 2)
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

            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <SignaturePad
                  label="Tanda Tangan Pihak Rental (Desaka)"
                  value={form.signatureRental}
                  onChange={(signatureRental) =>
                    setForm({ ...form, signatureRental })
                  }
                />
                <SignaturePad
                  label="Tanda Tangan Penyewa (Customer)"
                  value={form.signatureRenter}
                  onChange={(signatureRenter) =>
                    setForm({ ...form, signatureRenter })
                  }
                />
              </div>

              <div className="flex justify-end">
                <button
                  type="button"
                  disabled={saving}
                  onClick={handleSaveInteractive}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#C2410C] text-white text-sm font-semibold hover:bg-[#EA580C] disabled:opacity-50 cursor-pointer"
                >
                  <Save size={16} />
                  {saving ? "Menyimpan..." : "Simpan Perubahan"}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
