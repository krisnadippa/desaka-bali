"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  ArrowLeft,
  Car,
  Check,
  CheckCircle2,
  Clock,
  MapPin,
  MessageCircle,
  Phone,
  Sparkles,
  User,
  Users,
} from "lucide-react";
import { PublicFooter, PublicNavbar } from "@/components/PublicShell";
import DatePickerField from "@/components/DatePickerField";
import MapPinPicker from "@/components/MapPinPicker";
import VehicleAvailabilityCalendar, {
  type BookedDateRange,
} from "@/components/VehicleAvailabilityCalendar";
import { formatRupiah, type Vehicle } from "@/lib/admin-data";
import {
  getDateTimeConstraints,
  isRangeAvailableWithTime,
} from "@/lib/rental-availability";
import {
  add12HoursToTime,
  computeBookingOvertimeFee,
  computeServiceDays,
  getVehicleDisplaySummary,
  getVehicleModePrices,
  type VehicleServiceMode,
} from "@/lib/vehicle-meta";

const TIME_SLOTS = [
  "07:00",
  "08:00",
  "09:00",
  "10:00",
  "11:00",
  "12:00",
  "13:00",
  "14:00",
  "15:00",
  "16:00",
  "17:00",
  "18:00",
  "19:00",
  "20:00",
  "21:00",
  "22:00",
];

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
  relatedVehicles = [],
}: {
  vehicle: Vehicle;
  bookedRanges: BookedDateRange[];
  initialStartDate?: string;
  initialEndDate?: string;
  relatedVehicles?: Vehicle[];
}) {
  const images = getVehicleImages(vehicle);
  const [activeImageIdx, setActiveImageIdx] = useState(0);

  // Step 1: Data Penyewa & Pengiriman
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [deliveryLocation, setDeliveryLocation] = useState("");
  const [mapsUrl, setMapsUrl] = useState("");

  const totalUnits = Math.max(1, Number(vehicle.totalUnits || 1));
  const { discountPct } = useMemo(() => getVehicleDisplaySummary(vehicle), [vehicle]);
  const hasDiscount = discountPct > 0;
  const { selfDrivePrice, withDriverPrice } = useMemo(
    () => getVehicleModePrices(vehicle),
    [vehicle]
  );
  const initialMode: VehicleServiceMode =
    selfDrivePrice > 0 ? "self_drive" : withDriverPrice > 0 ? "with_driver" : "self_drive";

  // Step 2: Tanggal & Jam Sewa
  const [startDate, setStartDate] = useState(initialStartDate || "");
  const [pickupTime, setPickupTime] = useState("09:00");
  const [endDate, setEndDate] = useState(initialEndDate || "");
  const [returnTime, setReturnTime] = useState(() =>
    initialMode === "with_driver" ? add12HoursToTime("09:00").time : "09:00"
  );
  const [notes, setNotes] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState("");
  const [confirmedCode, setConfirmedCode] = useState("");

  const [serviceMode, setServiceMode] = useState<VehicleServiceMode>(initialMode);
  const handleServiceModeChange = (mode: VehicleServiceMode) => {
    setServiceMode(mode);
    if (mode === "with_driver") {
      const { time: nextRet, crossesMidnight } = add12HoursToTime(pickupTime);
      setReturnTime(nextRet);
      if (startDate && (!endDate || endDate < startDate)) {
        if (crossesMidnight) {
          const d = new Date(`${startDate}T00:00:00`);
          d.setDate(d.getDate() + 1);
          setEndDate(d.toISOString().split("T")[0]);
        } else {
          setEndDate(startDate);
        }
      }
    } else {
      setReturnTime(pickupTime);
    }
  };
  const dailyPrice =
    serviceMode === "with_driver" && withDriverPrice > 0
      ? withDriverPrice
      : selfDrivePrice > 0
        ? selfDrivePrice
        : getDiscountedPrice(vehicle.pricePerDay, vehicle.discount);
  const rentalDays = useMemo(
    () => computeServiceDays(startDate, endDate, serviceMode, pickupTime, returnTime),
    [startDate, endDate, serviceMode, pickupTime, returnTime]
  );
  const baseTotal = dailyPrice * rentalDays;
  const overtime = useMemo(
    () =>
      computeBookingOvertimeFee({
        startDate,
        endDate: endDate && endDate >= startDate ? endDate : startDate,
        pickupTime,
        returnTime,
        dailyRate: dailyPrice,
        serviceMode,
      }),
    [startDate, endDate, pickupTime, returnTime, dailyPrice, serviceMode]
  );
  const estimatedTotal = baseTotal + overtime.overtimeFee;

  const startConstraints = useMemo(
    () =>
      startDate
        ? getDateTimeConstraints(bookedRanges, totalUnits, startDate)
        : { earliestPickupTime: null, latestReturnTime: null },
    [bookedRanges, totalUnits, startDate]
  );

  const endConstraints = useMemo(
    () =>
      endDate && endDate > startDate
        ? getDateTimeConstraints(bookedRanges, totalUnits, endDate)
        : { earliestPickupTime: null, latestReturnTime: null },
    [bookedRanges, totalUnits, startDate, endDate]
  );

  const applyStartDate = (nextStart: string, nextEnd?: string) => {
    setStartDate(nextStart);
    let effectivePickup = pickupTime;
    if (nextStart) {
      const { earliestPickupTime } = getDateTimeConstraints(bookedRanges, totalUnits, nextStart);
      if (earliestPickupTime && pickupTime < earliestPickupTime) {
        effectivePickup = TIME_SLOTS.find((t) => t >= earliestPickupTime) || earliestPickupTime;
        setPickupTime(effectivePickup);
        if (serviceMode === "with_driver") {
          setReturnTime(add12HoursToTime(effectivePickup).time);
        }
      }
    }
    if (nextEnd !== undefined) {
      setEndDate(nextEnd);
    } else if (serviceMode === "with_driver" && nextStart && (!endDate || endDate < nextStart)) {
      const { crossesMidnight } = add12HoursToTime(effectivePickup);
      if (crossesMidnight) {
        const d = new Date(`${nextStart}T00:00:00`);
        d.setDate(d.getDate() + 1);
        setEndDate(d.toISOString().split("T")[0]);
      } else {
        setEndDate(nextStart);
      }
    } else if (endDate && nextStart && endDate < nextStart) {
      setEndDate("");
    }
  };

  const handleConfirmBooking = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError("");

    if (!customerName.trim()) {
      setFormError("Mohon isi nama lengkap Anda terlebih dahulu.");
      return;
    }
    if (!customerPhone.trim()) {
      setFormError("Mohon isi nomor telepon / WhatsApp aktif Anda.");
      return;
    }
    if (!deliveryLocation.trim()) {
      setFormError("Mohon isi alamat atau lokasi pengiriman kendaraan.");
      return;
    }
    if (!startDate) {
      setFormError("Mohon pilih tanggal mulai sewa.");
      return;
    }

    const effectiveEndDate = endDate && endDate >= startDate ? endDate : startDate;

    if (
      !isRangeAvailableWithTime(
        bookedRanges,
        totalUnits,
        startDate,
        pickupTime,
        effectiveEndDate,
        returnTime
      )
    ) {
      setFormError(
        startConstraints.earliestPickupTime && pickupTime < startConstraints.earliestPickupTime
          ? `Unit baru tersedia mulai jam ${startConstraints.earliestPickupTime} pada tanggal ${startDate}. Silakan sesuaikan jam antar.`
          : endConstraints.latestReturnTime && returnTime > endConstraints.latestReturnTime
            ? `Unit harus dikembalikan maksimal jam ${endConstraints.latestReturnTime} pada tanggal ${effectiveEndDate}.`
            : "Jadwal dan jam yang dipilih bentrok dengan pemesanan lain. Silakan pilih waktu lain."
      );
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customerName: customerName.trim(),
          customerPhone: customerPhone.trim(),
          deliveryLocation: deliveryLocation.trim(),
          mapsUrl: mapsUrl.trim() || null,
          vehicleId: vehicle.id,
          vehicleName: vehicle.name,
          startDate,
          pickupTime,
          endDate: effectiveEndDate,
          returnTime,
          durationDays: rentalDays,
          dailyRate: dailyPrice,
          totalPrice: estimatedTotal,
          serviceMode,
          notes:
            [
              notes.trim(),
              overtime.overtimeFee > 0
                ? `${overtime.breakdownText} (+${formatRupiah(overtime.overtimeFee)})`
                : "",
            ]
              .filter(Boolean)
              .join(" • ") || null,
        }),
      });

      const json = await res.json();
      if (!res.ok) {
        setFormError(json?.error || "Gagal menyimpan booking. Silakan coba lagi.");
        return;
      }

      const bookingCode = json?.booking?.bookingCode || "";
      setConfirmedCode(bookingCode);

      const lines = [
        `Halo Admin *Desaka Bali*,`,
        `Saya ingin konfirmasi booking kendaraan berikut:`,
        ``,
        bookingCode ? `*No. Booking:* ${bookingCode}` : null,
        ``,
        `*Data Pemesan*`,
        `• Nama: ${customerName.trim()}`,
        `• No. WhatsApp: ${customerPhone.trim()}`,
        ``,
        `*Detail Kendaraan & Jadwal*`,
        `• Unit: ${vehicle.name} (${vehicle.type})`,
        `• Layanan: ${serviceMode === "with_driver" ? "Dengan Driver (12 jam/hari)" : "Lepas Kunci / Self Drive (24 jam/hari)"}`,
        `• Pengantaran: ${startDate} • Jam ${pickupTime}`,
        `• Pengembalian: ${effectiveEndDate} • Jam ${returnTime}`,
        `• Durasi: ${serviceMode === "with_driver" ? `${rentalDays} hari (${rentalDays * 12} jam • 12 jam/hari)` : `${rentalDays} hari`}`,
        ``,
        `*Lokasi Pengantaran*`,
        `• Alamat: ${deliveryLocation.trim()}`,
        mapsUrl.trim() ? `• Google Maps:` : null,
        mapsUrl.trim() ? `${mapsUrl.trim()}` : null,
        ``,
        `*Estimasi Total:* ${formatRupiah(estimatedTotal)}`,
        overtime.overtimeFee > 0
          ? `• Tambahan Waktu: ${overtime.breakdownText} (+${formatRupiah(overtime.overtimeFee)})`
          : null,
        notes.trim() ? `*Catatan:* ${notes.trim()}` : null,
        ``,
        `Mohon konfirmasi ketersediaan unitnya. Terima kasih!`,
      ].filter((line) => line !== null);

      window.open(
        `https://wa.me/6281339711438?text=${encodeURIComponent(lines.join("\n"))}`,
        "_blank",
        "noopener,noreferrer"
      );
    } catch {
      setFormError("Terjadi kesalahan koneksi. Silakan coba lagi.");
    } finally {
      setSubmitting(false);
    }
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
            <div className="lg:col-span-7 xl:col-span-8 space-y-6">
              {/* Photo Gallery */}
              <div className="rounded-2xl overflow-hidden border border-[#E7E5E4] bg-white shadow-sm">
                <div className="relative aspect-[4/3] max-h-[520px] w-full bg-white">
                  <img
                    src={images[activeImageIdx] || images[0]}
                    alt={vehicle.name}
                    className="w-full h-full object-contain p-2 sm:p-4"
                  />
                  {hasDiscount && (
                    <span className="absolute top-4 left-4 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#EA580C] text-white text-[12px] font-bold shadow">
                      <Sparkles className="w-3.5 h-3.5" />
                      Save {discountPct}%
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
                  applyStartDate(s, e);
                  if (e) {
                    const { latestReturnTime } = getDateTimeConstraints(bookedRanges, totalUnits, e);
                    if (latestReturnTime && returnTime > latestReturnTime) {
                      const validRet = [...TIME_SLOTS].reverse().find((t) => t <= latestReturnTime);
                      if (validRet) setReturnTime(validRet);
                    }
                  }
                }}
              />
            </div>

            {/* Right: Complete Booking Form */}
            <aside className="lg:col-span-5 xl:col-span-4 lg:sticky lg:top-24">
              <form
                onSubmit={handleConfirmBooking}
                className="rounded-2xl border border-[#E7E5E4] bg-white p-6 shadow-md space-y-5"
              >
                <div className="pb-4 border-b border-[#E7E5E4]/70">
                  <span className="text-[12px] font-medium text-[#57534E]">
                    Tarif Harian
                  </span>
                  <div className="flex items-baseline gap-2 mt-0.5">
                    <span className="font-[family-name:var(--font-plus-jakarta)] text-[26px] font-extrabold text-[#C2410C] tabular-nums">
                      {formatRupiah(dailyPrice)}
                    </span>
                    <span className="text-[13px] text-[#57534E]">
                      {serviceMode === "with_driver" ? "/ 12 jam" : "/ hari"}
                    </span>
                  </div>
                  {hasDiscount && (
                    <div className="text-[12.5px] text-[#A8A29E] line-through tabular-nums">
                      {formatRupiah(vehicle.pricePerDay)}
                    </div>
                  )}
                </div>

                {/* Mode Sewa: Lepas Kunci / Dengan Driver */}
                {(selfDrivePrice > 0 || withDriverPrice > 0) && (
                  <div className="space-y-2">
                    <p className="text-[11.5px] font-bold uppercase tracking-wider text-[#B45309]">
                      Pilih Layanan Sewa
                    </p>
                    <div className="flex flex-col gap-2">
                      {selfDrivePrice > 0 && (
                        <button
                          type="button"
                          onClick={() => handleServiceModeChange("self_drive")}
                          className={`w-full px-3.5 py-2.5 rounded-xl border text-left flex items-center justify-between gap-2 transition-all cursor-pointer ${
                            serviceMode === "self_drive"
                              ? "border-[#EA580C] bg-orange-50/70 ring-1 ring-[#EA580C]"
                              : "border-[#E7E5E4] bg-white hover:border-[#EA580C]/50"
                          }`}
                        >
                          <p className="text-[12.5px] font-bold text-[#1C1917]">Lepas Kunci</p>
                          <p className="text-[12px] text-[#C2410C] font-semibold tabular-nums">
                            {formatRupiah(selfDrivePrice)}
                            <span className="text-[11px] font-normal text-[#57534E]"> /hari</span>
                          </p>
                        </button>
                      )}
                      {withDriverPrice > 0 && (
                        <button
                          type="button"
                          onClick={() => handleServiceModeChange("with_driver")}
                          className={`w-full px-3.5 py-2.5 rounded-xl border text-left flex items-center justify-between gap-2 transition-all cursor-pointer ${
                            serviceMode === "with_driver"
                              ? "border-[#EA580C] bg-orange-50/70 ring-1 ring-[#EA580C]"
                              : "border-[#E7E5E4] bg-white hover:border-[#EA580C]/50"
                          }`}
                        >
                          <p className="text-[12.5px] font-bold text-[#1C1917]">Dengan Driver</p>
                          <p className="text-[12px] text-[#C2410C] font-semibold tabular-nums">
                            {formatRupiah(withDriverPrice)}
                            <span className="text-[11px] font-normal text-[#57534E]"> /12 jam</span>
                          </p>
                        </button>
                      )}
                    </div>
                    {serviceMode === "with_driver" && (
                      <div className="rounded-xl bg-amber-50 border border-amber-200 px-3 py-2 text-[11.5px] text-amber-800 leading-relaxed">
                        <strong>Info Dengan Driver:</strong> Layanan dengan driver berlaku maksimal{" "}
                        <strong>12 jam per hari</strong>. Jika sewa 2 hari, setiap hari tetap dihitung 12 jam (2 × 12 jam).
                      </div>
                    )}
                  </div>
                )}

                {/* Step 1: Data Customer */}
                <div className="space-y-3">
                  <p className="text-[11.5px] font-bold uppercase tracking-wider text-[#B45309]">
                    1. Data Pemesan
                  </p>

                  <label className="flex flex-col gap-1">
                    <span className="text-[12px] font-semibold text-[#1C1917]">
                      Nama Lengkap *
                    </span>
                    <div className="relative">
                      <User className="w-4 h-4 text-[#A8A29E] absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        required
                        value={customerName}
                        onChange={(e) => setCustomerName(e.target.value)}
                        placeholder="Nama lengkap Anda"
                        className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-[#E7E5E4] text-[13.5px] focus:outline-none focus:border-[#C2410C]"
                      />
                    </div>
                  </label>

                  <label className="flex flex-col gap-1">
                    <span className="text-[12px] font-semibold text-[#1C1917]">
                      No. Telepon / WhatsApp *
                    </span>
                    <div className="relative">
                      <Phone className="w-4 h-4 text-[#A8A29E] absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="tel"
                        required
                        value={customerPhone}
                        onChange={(e) => setCustomerPhone(e.target.value)}
                        placeholder="0812xxxxxxxx"
                        className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-[#E7E5E4] text-[13.5px] focus:outline-none focus:border-[#C2410C]"
                      />
                    </div>
                  </label>

                  <label className="flex flex-col gap-1">
                    <span className="text-[12px] font-semibold text-[#1C1917]">
                      Alamat / Lokasi Pengiriman *
                    </span>
                    <div className="relative">
                      <MapPin className="w-4 h-4 text-[#A8A29E] absolute left-3 top-3" />
                      <textarea
                        required
                        rows={2}
                        value={deliveryLocation}
                        onChange={(e) => setDeliveryLocation(e.target.value)}
                        placeholder="Contoh: Bandara Ngurah Rai / Nama Hotel & Alamat di Bali"
                        className="w-full pl-9 pr-3 py-2 rounded-xl border border-[#E7E5E4] text-[13.5px] focus:outline-none focus:border-[#C2410C]"
                      />
                    </div>
                  </label>

                  <MapPinPicker
                    mapsUrl={mapsUrl}
                    onChangeMapsUrl={setMapsUrl}
                    onSuggestAddress={(addr) => {
                      if (!deliveryLocation.trim()) {
                        setDeliveryLocation(addr);
                      }
                    }}
                  />
                </div>

                {/* Step 2: Tanggal & Jam Sewa */}
                <div className="space-y-3 pt-2 border-t border-[#E7E5E4]/60">
                  <p className="text-[11.5px] font-bold uppercase tracking-wider text-[#B45309]">
                    2. Tanggal &amp; Jam Sewa
                  </p>

                  <div className="grid grid-cols-12 gap-2.5">
                    <div className="col-span-7 flex flex-col gap-1">
                      <span className="text-[12px] font-semibold text-[#1C1917]">
                        Tanggal Mulai *
                      </span>
                      <DatePickerField
                        value={startDate}
                        onChange={(val) => applyStartDate(val)}
                        bookedRanges={bookedRanges}
                        totalUnits={totalUnits}
                        placeholder="Pilih tanggal"
                      />
                    </div>
                    <label className="col-span-5 flex flex-col gap-1">
                      <span className="text-[12px] font-semibold text-[#1C1917]">
                        Jam Antar
                      </span>
                      <div className="relative">
                        <Clock className="w-3.5 h-3.5 text-[#57534E] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <select
                          value={pickupTime}
                          onChange={(e) => {
                            const nextVal = e.target.value;
                            setPickupTime(nextVal);
                            if (serviceMode === "with_driver") {
                              setReturnTime(add12HoursToTime(nextVal).time);
                            }
                          }}
                          className="w-full pl-8 pr-2 py-2.5 rounded-xl border border-[#E7E5E4] bg-white text-[13.5px] font-medium text-[#1C1917] focus:outline-none focus:border-[#C2410C]"
                        >
                          {TIME_SLOTS.map((t) => {
                            const disabled = Boolean(
                              startConstraints.earliestPickupTime &&
                                t < startConstraints.earliestPickupTime
                            );
                            return (
                              <option key={t} value={t} disabled={disabled}>
                                {t}
                                {disabled ? " (Belum kembali)" : ""}
                              </option>
                            );
                          })}
                        </select>
                      </div>
                    </label>

                    <div className="col-span-7 flex flex-col gap-1">
                      <span className="text-[12px] font-semibold text-[#1C1917]">
                        Tanggal Selesai *
                      </span>
                      <DatePickerField
                        value={endDate}
                        min={startDate || undefined}
                        onChange={(val) => {
                          setEndDate(val);
                          if (val && startDate && val > startDate) {
                            const { latestReturnTime } = getDateTimeConstraints(bookedRanges, totalUnits, val);
                            if (latestReturnTime && returnTime > latestReturnTime) {
                              const validRet = [...TIME_SLOTS].reverse().find((t) => t <= latestReturnTime);
                              if (validRet) setReturnTime(validRet);
                            }
                          }
                        }}
                        bookedRanges={bookedRanges}
                        totalUnits={totalUnits}
                        placeholder="Pilih tanggal"
                      />
                    </div>
                    <label className="col-span-5 flex flex-col gap-1">
                      <span className="text-[12px] font-semibold text-[#1C1917]">
                        Jam Kembali
                      </span>
                      <div className="relative">
                        <Clock className="w-3.5 h-3.5 text-[#57534E] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <select
                          value={returnTime}
                          onChange={(e) => setReturnTime(e.target.value)}
                          className="w-full pl-8 pr-2 py-2.5 rounded-xl border border-[#E7E5E4] bg-white text-[13.5px] font-medium text-[#1C1917] focus:outline-none focus:border-[#C2410C]"
                        >
                          {TIME_SLOTS.map((t) => {
                            const disabled = Boolean(
                              endConstraints.latestReturnTime &&
                                t > endConstraints.latestReturnTime
                            );
                            return (
                              <option key={t} value={t} disabled={disabled}>
                                {t}
                                {disabled ? " (Bentrok)" : ""}
                              </option>
                            );
                          })}
                        </select>
                      </div>
                    </label>
                  </div>

                  {(startConstraints.earliestPickupTime || endConstraints.latestReturnTime) && (
                    <div className="rounded-xl bg-amber-50 border border-amber-200 px-3 py-2 text-[12px] text-amber-800 space-y-0.5">
                      {startConstraints.earliestPickupTime && (
                        <p>
                          Unit baru tersedia mulai jam{" "}
                          <strong>{startConstraints.earliestPickupTime}</strong> di tanggal{" "}
                          {startDate} (menunggu pengembalian penyewa sebelumnya).
                        </p>
                      )}
                      {endConstraints.latestReturnTime && (
                        <p>
                          Maksimal jam kembali <strong>{endConstraints.latestReturnTime}</strong>{" "}
                          di tanggal {endDate} karena ada jadwal sewa berikutnya.
                        </p>
                      )}
                    </div>
                  )}

                  <label className="flex flex-col gap-1">
                    <span className="text-[12px] font-semibold text-[#1C1917]">
                      Catatan Tambahan (Opsional)
                    </span>
                    <input
                      type="text"
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="Misal: nomor penerbangan atau request khusus"
                      className="w-full px-3 py-2 rounded-xl border border-[#E7E5E4] text-[13px] focus:outline-none focus:border-[#C2410C]"
                    />
                  </label>
                </div>

                {/* Summary */}
                <div className="rounded-xl bg-[#FAF9F6] border border-[#E7E5E4]/80 p-3.5 space-y-1.5">
                  <div className="flex items-center justify-between text-[13px] text-[#57534E]">
                    <span>Lama Sewa</span>
                    <span className="font-semibold text-[#1C1917]">
                      {serviceMode === "with_driver"
                        ? `${rentalDays} hari (${rentalDays * 12} jam • 12 jam/hari)`
                        : `${rentalDays} hari`}
                    </span>
                  </div>
                  {overtime.overtimeFee > 0 && (
                    <>
                      <div className="flex items-center justify-between text-[12.5px] text-[#57534E]">
                        <span>Biaya Sewa Dasar</span>
                        <span className="font-medium text-[#1C1917] tabular-nums">
                          {formatRupiah(baseTotal)}
                        </span>
                      </div>
                      <div className="rounded-lg bg-rose-50 border border-rose-200 px-2.5 py-2 space-y-0.5">
                        <div className="flex items-center justify-between text-[12.5px] font-semibold text-rose-700">
                          <span>Tambahan Waktu ({overtime.extraHours} jam)</span>
                          <span className="tabular-nums">+{formatRupiah(overtime.overtimeFee)}</span>
                        </div>
                        <p className="text-[11px] text-rose-600 leading-snug">
                          Jam kembali ({returnTime}) melebihi jam {overtime.expectedReturnTime} ({overtime.breakdownText}).
                        </p>
                      </div>
                    </>
                  )}
                  <div className="flex items-center justify-between pt-1.5 border-t border-[#E7E5E4]/60">
                    <span className="text-[13px] text-[#57534E]">Estimasi Total</span>
                    <span className="font-[family-name:var(--font-plus-jakarta)] text-[17px] font-bold text-[#C2410C] tabular-nums">
                      {formatRupiah(estimatedTotal)}
                    </span>
                  </div>
                </div>

                {formError && (
                  <div className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-[12.5px] text-rose-700">
                    {formError}
                  </div>
                )}

                {confirmedCode && (
                  <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3.5 py-3 text-[12.5px] text-emerald-800 flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    <span>
                      Booking <strong>{confirmedCode}</strong> berhasil dikirim ke sistem admin! Silakan lanjutkan konfirmasi di WhatsApp.
                    </span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-[#C2410C] text-white text-[14px] font-semibold hover:bg-[#9A3412] disabled:opacity-60 transition-colors cursor-pointer shadow-sm"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>
                    {submitting
                      ? "Mengirim Booking..."
                      : "Konfirmasi & Booking via WhatsApp"}
                  </span>
                </button>
              </form>
            </aside>
          </div>

          {relatedVehicles.length > 0 && (
            <section className="mt-14 pt-10 border-t border-[#E7E5E4]">
              <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#C2410C] mb-1">
                    Armada Tersedia
                  </p>
                  <h2 className="font-[family-name:var(--font-plus-jakarta)] text-[22px] sm:text-[26px] font-bold tracking-[-0.02em] text-[#1C1917]">
                    Pilihan Kendaraan Lainnya
                  </h2>
                </div>
                <Link
                  href="/kendaraan"
                  className="text-[13px] font-semibold text-[#C2410C] hover:text-[#9A3412] transition-colors"
                >
                  Lihat Semua Armada →
                </Link>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                {relatedVehicles.map((item) => {
                  const thumb = getVehicleImages(item)[0] || "/images/hero-bg.png";
                  const modePrices = getVehicleModePrices(item);
                  const lowestPrice = Math.min(
                    ...[
                      modePrices.selfDrivePrice > 0 ? modePrices.selfDrivePrice : Infinity,
                      modePrices.withDriverPrice > 0 ? modePrices.withDriverPrice : Infinity,
                    ]
                  );
                  const displayPrice = Number.isFinite(lowestPrice)
                    ? lowestPrice
                    : item.pricePerDay;

                  return (
                    <Link
                      key={item.id}
                      href={`/kendaraan/${item.id}`}
                      className="group bg-white rounded-2xl border border-[#E7E5E4] overflow-hidden shadow-xs hover:shadow-md hover:border-[#C2410C]/40 transition-all flex flex-col"
                    >
                      <div className="relative aspect-[4/3] bg-[#F5F5F4] overflow-hidden">
                        <img
                          src={thumb}
                          alt={item.name}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                        />
                        {item.type && (
                          <span className="absolute top-3 left-3 inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/95 backdrop-blur-xs text-[11px] font-semibold text-[#1C1917] shadow-xs">
                            <Car className="w-3 h-3 text-[#C2410C]" />
                            {item.type}
                          </span>
                        )}
                      </div>
                      <div className="p-4 flex flex-col flex-1 justify-between gap-3">
                        <div>
                          <p className="text-[11px] font-medium text-[#78716C] flex items-center gap-1.5 mb-1">
                            <Users className="w-3 h-3" />
                            {item.capacity} Kursi{item.brand ? ` · ${item.brand}` : ""}
                          </p>
                          <h3 className="font-[family-name:var(--font-plus-jakarta)] text-[15px] font-bold text-[#1C1917] group-hover:text-[#C2410C] transition-colors line-clamp-2">
                            {item.name}
                          </h3>
                        </div>
                        <div className="pt-2.5 border-t border-[#F5F5F4] flex items-baseline justify-between">
                          <span className="text-[11px] text-[#78716C]">Mulai dari</span>
                          <span className="font-[family-name:var(--font-plus-jakarta)] text-[15px] font-bold text-[#C2410C] tabular-nums">
                            {formatRupiah(displayPrice)}
                            <span className="text-[11px] font-normal text-[#78716C]"> /hari</span>
                          </span>
                        </div>
                      </div>
                    </Link>
                  );
                })}
              </div>
            </section>
          )}
        </div>
      </main>

      <PublicFooter />
    </div>
  );
}
