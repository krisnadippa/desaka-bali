"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  ArrowLeft,
  Car,
  Check,
  MapPin,
  MessageCircle,
  Sparkles,
  Users,
} from "lucide-react";
import { PublicFooter, PublicNavbar } from "@/components/PublicShell";
import DatePickerField from "@/components/DatePickerField";
import VehicleAvailabilityCalendar, {
  type BookedDateRange,
} from "@/components/VehicleAvailabilityCalendar";
import { formatRupiah, type Vehicle } from "@/lib/admin-data";

function getVehicleImages(veh: Vehicle): string[] {
  if (!veh.imageUrl) return ["/images/gambarsatu1.jpeg"];
  const urls = veh.imageUrl
    .split(",")
    .map((u) => u.trim())
    .filter(Boolean);
  return urls.length > 0 ? urls : ["/images/gambarsatu1.jpeg"];
}

function getDiscountedPrice(price: number, discount?: number): number {
  const pct = Number(discount || 0);
  if (pct > 0 && pct <= 100) {
    return Math.round(price * (1 - pct / 100));
  }
  return price;
}

function computeRentalDays(startDate: string, endDate: string): number {
  if (!startDate) return 1;
  if (!endDate || endDate <= startDate) return 1;
  const s = new Date(`${startDate}T00:00:00`);
  const e = new Date(`${endDate}T00:00:00`);
  if (Number.isNaN(s.getTime()) || Number.isNaN(e.getTime())) return 1;
  const diff = Math.round((e.getTime() - s.getTime()) / (1000 * 60 * 60 * 24));
  return Math.max(1, diff);
}

export default function KendaraanDetailClient({
  vehicle,
  bookedRanges,
  initialStartDate,
  initialEndDate,
}: {
  vehicle: Vehicle;
  bookedRanges: BookedDateRange[];
  initialStartDate?: string;
  initialEndDate?: string;
}) {
  const images = getVehicleImages(vehicle);
  const [activeImageIdx, setActiveImageIdx] = useState(0);
  const [startDate, setStartDate] = useState(initialStartDate || "");
  const [endDate, setEndDate] = useState(initialEndDate || "");

  const totalUnits = Math.max(1, Number(vehicle.totalUnits || 1));
  const hasDiscount = Number(vehicle.discount || 0) > 0;
  const dailyPrice = getDiscountedPrice(vehicle.pricePerDay, vehicle.discount);
  const rentalDays = useMemo(
    () => computeRentalDays(startDate, endDate),
    [startDate, endDate]
  );
  const estimatedTotal = dailyPrice * rentalDays;

  const handleWhatsAppBooking = () => {
    const lines = [
      `Halo Desaka, saya ingin menyewa kendaraan:`,
      `• Kendaraan: ${vehicle.name} (${vehicle.type})`,
      `• Kapasitas: ${vehicle.capacity} orang`,
      `• Opsi: ${vehicle.driverIncluded ? "Dengan Driver" : "Lepas Kunci / Self Drive"}`,
      `• Tarif/Hari: ${formatRupiah(dailyPrice)}`,
      startDate ? `• Tanggal Mulai: ${startDate}` : null,
      endDate ? `• Tanggal Selesai: ${endDate}` : null,
      startDate ? `• Durasi: ${rentalDays} hari` : null,
      startDate ? `• Estimasi Total: ${formatRupiah(estimatedTotal)}` : null,
    ].filter(Boolean);

    window.open(
      `https://wa.me/6281339711438?text=${encodeURIComponent(lines.join("\n"))}`,
      "_blank",
      "noopener,noreferrer"
    );
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF9F6] text-[#1C1917] font-[family-name:var(--font-be-vietnam)] antialiased">
      <PublicNavbar active="kendaraan" />

      <main className="flex-1 py-8 lg:py-12">
        <div className="max-w-[1480px] mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
          {/* Breadcrumb */}
          <Link
            href="/kendaraan"
            className="inline-flex items-center gap-2 text-[13.5px] font-semibold text-[#57534E] hover:text-[#C2410C] transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Kembali ke Daftar Kendaraan</span>
          </Link>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Left: Gallery, Info & Interactive Calendar */}
            <div className="lg:col-span-8 space-y-6">
              {/* Photo Gallery */}
              <div className="rounded-2xl overflow-hidden border border-[#E7E5E4] bg-white shadow-sm">
                <div className="relative h-[280px] sm:h-[400px] bg-[#FEF9EC]">
                  <img
                    src={images[activeImageIdx] || images[0]}
                    alt={vehicle.name}
                    className="w-full h-full object-cover"
                  />
                  {hasDiscount && (
                    <span className="absolute top-4 left-4 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#EA580C] text-white text-[12px] font-bold shadow">
                      <Sparkles className="w-3.5 h-3.5" />
                      Save {vehicle.discount}%
                    </span>
                  )}
                </div>

                {images.length > 1 && (
                  <div className="p-3 flex gap-2.5 overflow-x-auto bg-white border-t border-[#E7E5E4]/60">
                    {images.map((img, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => setActiveImageIdx(idx)}
                        className={`relative w-20 h-16 rounded-lg overflow-hidden border-2 shrink-0 cursor-pointer ${
                          activeImageIdx === idx
                            ? "border-[#EA580C]"
                            : "border-transparent opacity-70 hover:opacity-100"
                        }`}
                      >
                        <img
                          src={img}
                          alt={`${vehicle.name} ${idx + 1}`}
                          className="w-full h-full object-cover"
                        />
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Vehicle Details */}
              <div className="rounded-2xl border border-[#E7E5E4] bg-white p-6 sm:p-8 shadow-sm space-y-5">
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-3 text-[13px] font-semibold text-[#B45309]">
                    <span className="inline-flex items-center gap-1.5">
                      <Car className="w-4 h-4 text-[#C2410C]" />
                      {vehicle.brand} • {vehicle.type}
                    </span>
                    <span>•</span>
                    <span className="inline-flex items-center gap-1.5">
                      <Users className="w-4 h-4" />
                      {vehicle.capacity} seats
                    </span>
                    <span>•</span>
                    <span className="px-2.5 py-0.5 rounded-full bg-[#FEF3C7] text-[#9A3412] text-[12px]">
                      {totalUnits} unit tersedia
                    </span>
                  </div>
                  <h1 className="font-[family-name:var(--font-plus-jakarta)] text-[26px] sm:text-[34px] leading-[1.15] font-extrabold text-[#1C1917]">
                    {vehicle.name}
                  </h1>
                </div>

                <p className="text-[15px] leading-[24px] text-[#57534E] whitespace-pre-line">
                  {vehicle.description}
                </p>

                <div className="flex flex-wrap gap-2.5 pt-2">
                  <span className="inline-flex items-center gap-1.5 text-[13px] font-medium bg-[#FAF9F6] px-3.5 py-2 rounded-xl border border-[#E7E5E4]">
                    <Check className="w-4 h-4 text-[#15803D]" />
                    {vehicle.driverIncluded ? "Driver Included" : "Self Drive Available"}
                  </span>
                  {(vehicle.locations || []).map((loc, idx) => (
                    <span
                      key={idx}
                      className="inline-flex items-center gap-1.5 text-[13px] font-medium bg-[#FAF9F6] px-3.5 py-2 rounded-xl border border-[#E7E5E4]"
                    >
                      <MapPin className="w-4 h-4 text-[#C2410C]" />
                      {loc}
                    </span>
                  ))}
                </div>
              </div>

              {/* Availability Calendar */}
              <VehicleAvailabilityCalendar
                totalUnits={totalUnits}
                bookedRanges={bookedRanges}
                startDate={startDate}
                endDate={endDate}
                onChangeDates={(s, e) => {
                  setStartDate(s);
                  setEndDate(e);
                }}
              />
            </div>

            {/* Right: Sticky Booking Summary */}
            <aside className="lg:col-span-4 lg:sticky lg:top-24">
              <div className="rounded-2xl border border-[#E7E5E4] bg-white p-6 shadow-md space-y-5">
                <div className="pb-4 border-b border-[#E7E5E4]/70">
                  <span className="text-[12px] font-medium text-[#57534E]">
                    Tarif Harian
                  </span>
                  <div className="flex items-baseline gap-2 mt-0.5">
                    <span className="font-[family-name:var(--font-plus-jakarta)] text-[26px] font-extrabold text-[#C2410C] tabular-nums">
                      {formatRupiah(dailyPrice)}
                    </span>
                    <span className="text-[13px] text-[#57534E]">/ hari</span>
                  </div>
                  {hasDiscount && (
                    <div className="text-[12.5px] text-[#A8A29E] line-through tabular-nums">
                      {formatRupiah(vehicle.pricePerDay)}
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="flex flex-col gap-1.5">
                    <span className="text-[12px] font-semibold text-[#1C1917]">
                      Tanggal Mulai
                    </span>
                    <DatePickerField
                      value={startDate}
                      onChange={(val) => {
                        setStartDate(val);
                        if (endDate && val && endDate < val) setEndDate("");
                      }}
                      bookedRanges={bookedRanges}
                      totalUnits={totalUnits}
                      placeholder="Pilih mulai"
                    />
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <span className="text-[12px] font-semibold text-[#1C1917]">
                      Tanggal Selesai
                    </span>
                    <DatePickerField
                      value={endDate}
                      min={startDate || undefined}
                      onChange={setEndDate}
                      bookedRanges={bookedRanges}
                      totalUnits={totalUnits}
                      align="right"
                      placeholder="Pilih selesai"
                    />
                  </div>
                </div>

                <div className="rounded-xl bg-[#FAF9F6] border border-[#E7E5E4]/80 p-3.5 space-y-1.5">
                  <div className="flex items-center justify-between text-[13px] text-[#57534E]">
                    <span>Durasi Sewa</span>
                    <span className="font-semibold text-[#1C1917]">
                      {rentalDays} hari
                    </span>
                  </div>
                  <div className="flex items-center justify-between pt-1.5 border-t border-[#E7E5E4]/60">
                    <span className="text-[13px] text-[#57534E]">Estimasi Total</span>
                    <span className="font-[family-name:var(--font-plus-jakarta)] text-[17px] font-bold text-[#C2410C] tabular-nums">
                      {formatRupiah(estimatedTotal)}
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleWhatsAppBooking}
                  className="w-full inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-[#C2410C] text-white text-[14px] font-semibold hover:bg-[#9A3412] transition-colors cursor-pointer shadow-sm"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>Book Vehicle via WhatsApp</span>
                </button>
              </div>
            </aside>
          </div>
        </div>
      </main>

      <PublicFooter />
    </div>
  );
}
