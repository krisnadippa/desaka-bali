"use client";

import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { RentalFormData } from "@/lib/rental-agreement";
import InvoicePreview from "@/components/admin/agreement/InvoicePreview";

export default function PublicInvoiceDetailPage() {
  const params = useParams<{ id: string }>();
  const contractId = params?.id || "";

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [form, setForm] = useState<RentalFormData | null>(null);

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

  if (loading) {
    return (
      <div className="min-h-screen bg-[#FAF9F6] flex items-center justify-center p-6 text-sm text-slate-500">
        Memuat dokumen invoice...
      </div>
    );
  }

  if (error || !form) {
    return (
      <div className="min-h-screen bg-[#FAF9F6] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white rounded-2xl border border-slate-200 p-6 text-center space-y-2 shadow-sm">
          <p className="text-base font-bold text-rose-600">Dokumen Tidak Ditemukan</p>
          <p className="text-sm text-slate-600">{error}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FAF9F6] py-6 px-4 print:bg-white print:p-0">
      <div className="max-w-[900px] mx-auto space-y-5">
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm flex flex-wrap items-center justify-between gap-3 print:hidden">
          <div className="flex items-center gap-3">
            <img
              src="/images/logobaru.png"
              alt="Desaka"
              className="w-11 h-11 rounded-full object-contain shrink-0"
            />
            <div>
              <h1 className="text-base font-bold text-slate-900">
                {form.invoiceNumber || `INV-${contractId}`}
              </h1>
              <p className="text-xs text-slate-500">
                Dokumen Perjanjian Sewa &amp; Invoice — Desaka Bali
              </p>
            </div>
          </div>
        </div>

        <InvoicePreview data={form} contractId={contractId} />
      </div>
    </div>
  );
}
