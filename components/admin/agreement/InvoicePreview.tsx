"use client";

import { useRef, useState } from "react";
import { useReactToPrint } from "react-to-print";
import { Download, Printer } from "lucide-react";
import { DEFAULT_RENTAL_RULES, formatIDR, RentalFormData } from "@/lib/rental-agreement";
import VehicleConditionDiagram from "./VehicleConditionDiagram";

interface InvoicePreviewProps {
  contractId: string;
  data: RentalFormData;
}

export default function InvoicePreview({ contractId, data }: InvoicePreviewProps) {
  const printRef = useRef<HTMLDivElement>(null);
  const [downloadingPdf, setDownloadingPdf] = useState(false);

  const handlePrint = useReactToPrint({
    contentRef: printRef,
    documentTitle: `${data.invoiceNumber || contractId}-Desaka-Rental`,
  });

  const handleDownloadPdf = async () => {
    if (!printRef.current) return;
    setDownloadingPdf(true);
    try {
      const html2pdfModule = await import("html2pdf.js");
      const html2pdf = html2pdfModule.default;
      await html2pdf()
        .set({
          margin: [8, 8, 8, 8],
          filename: `${data.invoiceNumber || contractId}-Desaka-Rental.pdf`,
          image: { type: "jpeg", quality: 0.95 },
          html2canvas: { scale: 2, useCORS: true },
          jsPDF: { unit: "mm", format: "a4", orientation: "portrait" },
        })
        .from(printRef.current)
        .save();
    } catch (err) {
      console.error("PDF download error, falling back to print:", err);
      handlePrint();
    } finally {
      setDownloadingPdf(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-end gap-2 print:hidden">
        <button
          type="button"
          onClick={() => handlePrint()}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-300 bg-white text-slate-700 text-[13px] font-semibold hover:bg-slate-50 transition-colors cursor-pointer"
        >
          <Printer size={16} />
          Print
        </button>
        <button
          type="button"
          onClick={handleDownloadPdf}
          disabled={downloadingPdf}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#C2410C] text-white text-[13px] font-semibold hover:bg-[#EA580C] disabled:opacity-50 transition-colors cursor-pointer"
        >
          <Download size={16} />
          {downloadingPdf ? "Membuat PDF..." : "Download PDF"}
        </button>
      </div>

      {/* A4 Document */}
      <div
        ref={printRef}
        className="bg-white text-slate-900 border border-slate-200 rounded-2xl shadow-sm p-6 sm:p-10 max-w-[820px] mx-auto space-y-6 print:border-0 print:shadow-none print:p-0"
      >
        {/* Header */}
        <div className="flex flex-wrap items-start justify-between gap-4 pb-5 border-b-2 border-slate-800">
          <div className="flex items-center gap-3.5">
            <img
              src="/images/logobaru.png"
              alt="Desaka"
              className="w-20 h-20 rounded-full object-contain shrink-0"
            />
            <div>
              <h1 className="text-[24px] font-black tracking-tight text-[#E5B80B]">
                Desaka Travel
              </h1>
              <p className="text-[11.5px] text-slate-500 mt-0.5">
                Jl. Bukit Hijau Gg. Putri No.6, Jimbaran, Kec. Kuta Sel., Kabupaten Badung, Bali 80361
              </p>
              <p className="text-[11.5px] text-slate-500">
                Telp. 0813000430 • Email: dewatasaka88bali@gmail.com • www.desakacreation.com
              </p>
            </div>
          </div>
          <div className="text-right">
            <p className="text-[11px] font-bold uppercase tracking-widest text-slate-400">
              RENTAL AGREEMENT / INVOICE
            </p>
            <p className="text-[18px] font-black text-slate-900">
              {data.invoiceNumber || `INV-${contractId}`}
            </p>
            <p className="text-[11.5px] text-slate-500">Ref ID: {contractId}</p>
          </div>
        </div>

        {/* Renter & Vehicle Info */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-[12.5px]">
          <div className="rounded-xl bg-slate-50 p-4 border border-slate-200/80 space-y-1">
            <p className="text-[11px] font-bold uppercase tracking-wider text-orange-600 mb-1.5">
              Data Penyewa
            </p>
            <p>
              <span className="text-slate-500">Nama:</span>{" "}
              <span className="font-semibold">{data.renterName || "-"}</span>
            </p>
            <p>
              <span className="text-slate-500">{data.idType || "ID"}:</span>{" "}
              <span className="font-medium">{data.idNumber || "-"}</span>
            </p>
            <p>
              <span className="text-slate-500">No. HP / WA:</span>{" "}
              <span className="font-medium">{data.phone || "-"}</span>
            </p>
            <p>
              <span className="text-slate-500">Email:</span>{" "}
              <span className="font-medium">{data.email || "-"}</span>
            </p>
            <p>
              <span className="text-slate-500">Alamat:</span>{" "}
              <span className="font-medium">{data.address || "-"}</span>
            </p>
          </div>

          <div className="rounded-xl bg-slate-50 p-4 border border-slate-200/80 space-y-1">
            <p className="text-[11px] font-bold uppercase tracking-wider text-orange-600 mb-1.5">
              Kendaraan & Jadwal Sewa
            </p>
            <p>
              <span className="text-slate-500">Kendaraan:</span>{" "}
              <span className="font-semibold">{data.vehicleName || "-"}</span>
            </p>
            <p>
              <span className="text-slate-500">No. Polisi:</span>{" "}
              <span className="font-semibold">{data.policeNumber || "-"}</span>
            </p>
            <p>
              <span className="text-slate-500">Mulai:</span>{" "}
              <span className="font-medium">
                {data.startDate} {data.startTime}
              </span>
              {data.flightArrival ? ` (Flight: ${data.flightArrival})` : ""}
            </p>
            <p>
              <span className="text-slate-500">Selesai:</span>{" "}
              <span className="font-medium">
                {data.endDate} {data.endTime}
              </span>
              {data.flightDeparture ? ` (Flight: ${data.flightDeparture})` : ""}
            </p>
            <p>
              <span className="text-slate-500">Durasi:</span>{" "}
              <span className="font-semibold">
                {data.durationDays} Hari
                {data.durationHours > 0 ? ` (${data.durationHours} jam dibulatkan)` : ""}
              </span>
            </p>
            {(data.deliveryLocation || data.mapsUrl) && (
              <p>
                <span className="text-slate-500">Lokasi Pengantaran:</span>{" "}
                <span className="font-medium">
                  {data.deliveryLocation || "-"}
                </span>
                {data.mapsUrl && (
                  <>
                    {" "}
                    <a
                      href={data.mapsUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="text-[#C2410C] underline font-semibold print:hidden"
                    >
                      (Buka Maps)
                    </a>
                  </>
                )}
              </p>
            )}
          </div>
        </div>

        {/* Financial Summary */}
        <div className="rounded-xl border border-slate-200 overflow-hidden">
          <table className="w-full text-[12.5px]">
            <thead className="bg-slate-800 text-white">
              <tr>
                <th className="text-left px-4 py-2.5 font-semibold">Deskripsi Biaya</th>
                <th className="text-right px-4 py-2.5 font-semibold">Nominal</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              <tr>
                <td className="px-4 py-2">
                  Sewa Kendaraan ({data.durationDays} hari × {formatIDR(data.dailyRate)})
                </td>
                <td className="px-4 py-2 text-right font-medium tabular-nums">
                  {formatIDR(data.totalCharge)}
                </td>
              </tr>
              {data.additionalCharge > 0 && (
                <tr>
                  <td className="px-4 py-2">Biaya Tambahan / Ongkir</td>
                  <td className="px-4 py-2 text-right font-medium tabular-nums">
                    {formatIDR(data.additionalCharge)}
                  </td>
                </tr>
              )}
              {(data.lateFee || 0) > 0 && (
                <tr>
                  <td className="px-4 py-2 text-rose-700 font-medium">
                    Biaya Keterlambatan (Overtime){data.lateNote ? ` — ${data.lateNote}` : ""}
                  </td>
                  <td className="px-4 py-2 text-right font-semibold text-rose-700 tabular-nums">
                    {formatIDR(data.lateFee || 0)}
                  </td>
                </tr>
              )}
              {data.discount > 0 && (
                <tr>
                  <td className="px-4 py-2 text-emerald-700">Diskon</td>
                  <td className="px-4 py-2 text-right font-medium text-emerald-700 tabular-nums">
                    - {formatIDR(data.discount)}
                  </td>
                </tr>
              )}
              <tr className="bg-slate-50 font-semibold">
                <td className="px-4 py-2">Total Sewa</td>
                <td className="px-4 py-2 text-right tabular-nums">
                  {formatIDR(data.totalRental)}
                </td>
              </tr>
              {data.deposit > 0 && (
                <tr>
                  <td className="px-4 py-2">Deposit (Jaminan)</td>
                  <td className="px-4 py-2 text-right font-medium tabular-nums">
                    {formatIDR(data.deposit)}
                  </td>
                </tr>
              )}
              <tr className="bg-orange-50/70 font-bold text-slate-900">
                <td className="px-4 py-2.5">Total Pembayaran</td>
                <td className="px-4 py-2.5 text-right tabular-nums">
                  {formatIDR(data.totalPayment)}
                </td>
              </tr>
              <tr>
                <td className="px-4 py-2">Sudah Dibayar</td>
                <td className="px-4 py-2 text-right font-medium text-emerald-700 tabular-nums">
                  {formatIDR(data.amountPaidNow)}
                </td>
              </tr>
              <tr className="bg-slate-100 font-bold">
                <td className="px-4 py-2.5">Sisa Tagihan (Balance Due)</td>
                <td className="px-4 py-2.5 text-right text-[#C2410C] tabular-nums">
                  {formatIDR(data.balanceDue)}
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        {/* Fuel & Checklist */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-[12px]">
          <div className="rounded-xl border border-slate-200 p-3.5 space-y-1.5">
            <p className="font-bold text-slate-800">
              Indikator {data.vehicleType === "ev" ? "Baterai (EV)" : "BBM (Bensin)"}
            </p>
            <p className="text-slate-600">
              Tipe: <span className="font-semibold">{data.vehicleType === "ev" ? "Listrik (EV)" : "Bensin"}</span> • Level:{" "}
              <span className="font-bold text-[#EA580C]">{data.fuelLevel}%</span>
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 p-3.5 space-y-1.5">
            <p className="font-bold text-slate-800">Checklist Kelengkapan</p>
            <div className="flex flex-wrap gap-x-4 gap-y-1">
              {(data.checklist ?? []).map((item) => (
                <span key={item.id} className="inline-flex items-center gap-1 text-slate-700">
                  <span>{item.checked ? "☑" : "☐"}</span>
                  <span>{item.label}</span>
                </span>
              ))}
            </div>
          </div>
        </div>

        {/* Vehicle Condition Diagram */}
        <div className="space-y-2">
          <p className="text-[12px] font-bold uppercase tracking-wider text-slate-700">
            Diagram Kondisi Kendaraan
          </p>
          <VehicleConditionDiagram markers={data.damageMarkers ?? []} readOnly />
        </div>

        {/* Uploaded Photos */}
        {((data.ktpPhotos?.length ?? 0) > 0 || (data.carPhotos?.length ?? 0) > 0) && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {(data.ktpPhotos?.length ?? 0) > 0 && (
              <div className="space-y-1.5">
                <p className="text-[12px] font-bold text-slate-700">Foto Identitas (KTP/Passport)</p>
                <div className="grid grid-cols-2 gap-2">
                  {data.ktpPhotos.map((src, i) => (
                    <img
                      key={i}
                      src={src}
                      alt={`Foto ID ${i + 1}`}
                      className="w-full h-24 object-cover rounded-lg border border-slate-200"
                    />
                  ))}
                </div>
              </div>
            )}
            {(data.carPhotos?.length ?? 0) > 0 && (
              <div className="space-y-1.5">
                <p className="text-[12px] font-bold text-slate-700">Foto Kondisi Mobil</p>
                <div className="grid grid-cols-2 gap-2">
                  {data.carPhotos.map((src, i) => (
                    <img
                      key={i}
                      src={src}
                      alt={`Foto Mobil ${i + 1}`}
                      className="w-full h-24 object-cover rounded-lg border border-slate-200"
                    />
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Terms */}
        <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 text-[11px] text-slate-600 space-y-1">
          <p className="font-bold text-slate-800 text-[11.5px]">Syarat &amp; Ketentuan Sewa:</p>
          {(data.rentalRules && data.rentalRules.length > 0
            ? data.rentalRules
            : DEFAULT_RENTAL_RULES
          )
            .filter((r) => r.trim().length > 0)
            .map((rule, idx) => (
              <p key={idx}>
                {idx + 1}. {rule}
              </p>
            ))}
        </div>

        {/* Signatures */}
        <div className="grid grid-cols-2 gap-6 pt-2">
          <div className="text-center space-y-2">
            <p className="text-[12px] font-semibold text-slate-700">Pihak Rental (Desaka)</p>
            <div className="h-24 border border-dashed border-slate-300 rounded-xl flex items-center justify-center bg-slate-50/50">
              {data.signatureRental ? (
                <img
                  src={data.signatureRental}
                  alt="Tanda tangan rental"
                  className="max-h-20 object-contain"
                />
              ) : (
                <span className="text-[11px] text-slate-400">Belum ditandatangani</span>
              )}
            </div>
          </div>

          <div className="text-center space-y-2">
            <p className="text-[12px] font-semibold text-slate-700">
              Penyewa ({data.renterName || "Customer"})
            </p>
            <div className="h-24 border border-dashed border-slate-300 rounded-xl flex items-center justify-center bg-slate-50/50">
              {data.signatureRenter ? (
                <img
                  src={data.signatureRenter}
                  alt="Tanda tangan penyewa"
                  className="max-h-20 object-contain"
                />
              ) : (
                <span className="text-[11px] text-slate-400">Belum ditandatangani</span>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
