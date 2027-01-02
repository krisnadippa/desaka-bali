"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { ArrowLeft, CalendarCheck, CheckCircle2, Save } from "lucide-react";
import { Input, Textarea, CurrencyInput } from "@/components/admin/FormFields";
import Button from "@/components/admin/Button";
import DatePickerField from "@/components/DatePickerField";
import { useToast } from "@/components/admin/Toast";
import { formatRupiah } from "@/lib/admin-data";
import { getMinRemainingWithTime } from "@/lib/rental-availability";
import {
  add12HoursToTime,
  computeBookingOvertimeFee,
  computeServiceDays,
} from "@/lib/vehicle-meta";
import type { BookingRecord } from "@/lib/booking-storage";
import type { BookingVehicleOption } from "./page";

function computeDays(startDate: string, endDate: string): number {
  if (!startDate || !endDate || endDate <= startDate) return 1;
  const s = new Date(`${startDate}T00:00:00`);
  const e = new Date(`${endDate}T00:00:00`);
  if (Number.isNaN(s.getTime()) || Number.isNaN(e.getTime())) return 1;
  return Math.max(1, Math.round((e.getTime() - s.getTime()) / 86400000));
}

function getTodayIso(): string {
  return new Date().toISOString().split("T")[0];
}

function getTomorrowIso(): string {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  return d.toISOString().split("T")[0];
}

export default function CreateBookingClient({
  vehicles,
  initialBooking,
}: {
  vehicles: BookingVehicleOption[];
  initialBooking: BookingRecord | null;
}) {
  const router = useRouter();
  const { showToast } = useToast();
  const isEdit = Boolean(initialBooking?.id);

  const [customerName, setCustomerName] = useState(initialBooking?.customerName || "");
  const [customerPhone, setCustomerPhone] = useState(initialBooking?.customerPhone || "");
  const [deliveryLocation, setDeliveryLocation] = useState(
    initialBooking?.deliveryLocation || ""
  );
  const [mapsUrl, setMapsUrl] = useState(initialBooking?.mapsUrl || "");
  const [notes, setNotes] = useState(initialBooking?.notes || "");

  const [isOtherVehicle, setIsOtherVehicle] = useState<boolean>(() =>
    Boolean(
      initialBooking &&
        (initialBooking.vehicleId === "__backup__" ||
          (!initialBooking.vehicleId &&
            !vehicles.some(
              (v) =>
                v.name.toLowerCase() === (initialBooking.vehicleName || "").toLowerCase()
            )))
    )
  );
  const [customPlate, setCustomPlate] = useState(() => {
    const m = (initialBooking?.notes || "").match(
      /(?:Unit Cadangan|Plat Kendaraan Lain|Plat):\s*([^•\n\]]+)/i
    );
    return m ? m[1].trim() : "";
  });
  const [selectedPlate, setSelectedPlate] = useState(() => {
    const m = (initialBooking?.notes || "").match(/\[Plat:\s*([^\]]+)\]/i);
    return m ? m[1].trim() : "";
  });
  const [vehicleId, setVehicleId] = useState(
    initialBooking?.vehicleId ?? vehicles[0]?.id ?? ""
  );
  const [vehicleName, setVehicleName] = useState(
    initialBooking?.vehicleName || vehicles[0]?.name || ""
  );
  const [startDate, setStartDate] = useState(
    initialBooking?.startDate || getTodayIso()
  );
  const [pickupTime, setPickupTime] = useState(initialBooking?.pickupTime || "09:00");
  const [endDate, setEndDate] = useState(
    initialBooking?.endDate || getTomorrowIso()
  );
  const [returnTime, setReturnTime] = useState(initialBooking?.returnTime || "09:00");

  const [dailyRate, setDailyRate] = useState<number>(
    initialBooking?.dailyRate ?? vehicles[0]?.pricePerDay ?? 0
  );
  const [serviceMode, setServiceMode] = useState<"self_drive" | "with_driver">(
    initialBooking?.serviceMode || "self_drive"
  );
  const [autoApprove, setAutoApprove] = useState(false);
  const [saving, setSaving] = useState(false);

  const selectedVehicle = useMemo(
    () =>
      isOtherVehicle
        ? undefined
        : vehicles.find(
            (v) =>
              (vehicleId && v.id === vehicleId) ||
              v.name.toLowerCase() === vehicleName.toLowerCase()
          ),
    [isOtherVehicle, vehicles, vehicleId, vehicleName]
  );

  const durationDays = useMemo(
    () => computeServiceDays(startDate, endDate, serviceMode, pickupTime, returnTime),
    [startDate, endDate, serviceMode, pickupTime, returnTime]
  );
  const baseTotal = dailyRate * durationDays;
  const overtime = useMemo(
    () =>
      computeBookingOvertimeFee({
        startDate,
        endDate: endDate && endDate >= startDate ? endDate : startDate,
        pickupTime: pickupTime || "09:00",
        returnTime: returnTime || "09:00",
        dailyRate,
        serviceMode,
      }),
    [startDate, endDate, pickupTime, returnTime, dailyRate, serviceMode]
  );
  const totalPrice = baseTotal + overtime.overtimeFee;

  const totalUnits = selectedVehicle?.totalUnits || 1;
  const bookedRanges = selectedVehicle?.bookedRanges || [];
  const remainingUnits = useMemo(() => {
    if (!startDate) return totalUnits;
    return getMinRemainingWithTime(
      bookedRanges,
      totalUnits,
      startDate,
      pickupTime || "09:00",
      endDate || startDate,
      returnTime || "09:00"
    );
  }, [bookedRanges, totalUnits, startDate, pickupTime, endDate, returnTime]);

  const handleVehicleSelect = (id: string) => {
    if (id === "__other__") {
      setIsOtherVehicle(true);
      setVehicleId("__backup__");
      setVehicleName("");
      setCustomPlate("");
      setSelectedPlate("");
      setDailyRate(0);
      return;
    }
    setIsOtherVehicle(false);
    setSelectedPlate("");
    const found = vehicles.find((v) => v.id === id);
    if (!found) return;
    setVehicleId(found.id);
    setVehicleName(found.name);
    let nextMode = serviceMode;
    if (found.selfDrivePrice <= 0 && found.withDriverPrice > 0) {
      nextMode = "with_driver";
      setServiceMode("with_driver");
      setReturnTime(add12HoursToTime(pickupTime || "09:00").time);
      if (!isEdit && startDate && (!endDate || endDate < startDate)) {
        setEndDate(startDate);
      }
    }
    const nextRate =
      nextMode === "with_driver" && found.withDriverPrice > 0
        ? found.withDriverPrice
        : found.selfDrivePrice > 0
          ? found.selfDrivePrice
          : found.pricePerDay;
    setDailyRate(nextRate);
  };

  const handleModeChange = (mode: "self_drive" | "with_driver") => {
    setServiceMode(mode);
    if (mode === "with_driver") {
      const { time: nextRet, crossesMidnight } = add12HoursToTime(pickupTime || "09:00");
      setReturnTime(nextRet);
      if (!isEdit && startDate) {
        if (crossesMidnight) {
          const d = new Date(`${startDate}T00:00:00`);
          d.setDate(d.getDate() + 1);
          setEndDate(d.toISOString().split("T")[0]);
        } else {
          setEndDate(startDate);
        }
      }
    } else {
      setReturnTime(pickupTime || "09:00");
    }
    if (selectedVehicle) {
      const nextRate =
        mode === "with_driver" && selectedVehicle.withDriverPrice > 0
          ? selectedVehicle.withDriverPrice
          : selectedVehicle.selfDrivePrice > 0
            ? selectedVehicle.selfDrivePrice
            : selectedVehicle.pricePerDay;
      setDailyRate(nextRate);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customerName.trim() || !customerPhone.trim() || !deliveryLocation.trim()) {
      showToast("Nama customer, nomor telepon, dan alamat pengantaran wajib diisi.", "error");
      return;
    }
    if (!vehicleName.trim() || !startDate) {
      showToast("Kendaraan dan tanggal mulai wajib dipilih.", "error");
      return;
    }

    setSaving(true);
    try {
      const payload = {
        customerName: customerName.trim(),
        customerPhone: customerPhone.trim(),
        deliveryLocation: deliveryLocation.trim(),
        mapsUrl: mapsUrl.trim() || null,
        vehicleId,
        vehicleName: vehicleName.trim(),
        startDate,
        pickupTime: pickupTime || "09:00",
        endDate: endDate && endDate >= startDate ? endDate : startDate,
        returnTime: returnTime || "09:00",
        durationDays,
        dailyRate,
        totalPrice,
        serviceMode,
        plateNumber: isOtherVehicle
          ? customPlate.trim().toUpperCase() || null
          : selectedPlate.trim().toUpperCase() || null,
        notes:
          [
            notes
              .replace(/\s*•?\s*(?:Unit Cadangan|Plat Kendaraan Lain):\s*[^•\n]+/gi, "")
              .replace(/\s*\[Plat:\s*[^\]]+\]/gi, "")
              .trim(),
            isOtherVehicle && customPlate.trim()
              ? `Unit Cadangan: ${customPlate.trim().toUpperCase()}`
              : isOtherVehicle
                ? "Unit Cadangan"
                : selectedPlate.trim()
                  ? `[Plat: ${selectedPlate.trim().toUpperCase()}]`
                  : "",
          ]
            .filter(Boolean)
            .join(" • ") || null,
      };

      if (isEdit && initialBooking) {
        const res = await fetch(`/api/bookings?id=${encodeURIComponent(initialBooking.id)}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        const json = await res.json();
        if (!res.ok) {
          showToast(json?.error || "Gagal memperbarui booking", "error");
          return;
        }
        showToast("Data booking berhasil diperbarui.", "success");
        router.push("/admin/bookings");
        router.refresh();
        return;
      }

      const res = await fetch("/api/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) {
        showToast(json?.error || "Gagal membuat booking", "error");
        return;
      }

      const createdId = json?.booking?.id;
      if (autoApprove && createdId) {
        const accRes = await fetch(`/api/bookings?id=${encodeURIComponent(createdId)}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "approve" }),
        });
        if (accRes.ok) {
          showToast("Booking dibuat & langsung di-ACC menjadi Invoice!", "success");
          router.push("/admin/bookings");
          router.refresh();
          return;
        }
      }

      showToast("Booking baru berhasil dibuat.", "success");
      router.push("/admin/bookings");
      router.refresh();
    } catch {
      showToast("Terjadi kesalahan saat menyimpan booking.", "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6 max-w-5xl pb-12">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link
            href="/admin/bookings"
            className="p-2 rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
            title="Kembali ke List Booking"
          >
            <ArrowLeft size={16} />
          </Link>
          <div>
            <h1 className="text-[20px] font-bold text-slate-800">
              {isEdit ? `Edit Booking (${initialBooking?.bookingCode})` : "Create Booking"}
            </h1>
            <p className="text-[13px] text-slate-500 mt-0.5">
              {isEdit
                ? "Perbarui detail pemesan, jadwal sewa, atau kendaraan."
                : "Tambahkan pesanan kendaraan baru secara manual dari admin."}
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left 2 columns */}
        <div className="lg:col-span-2 space-y-5">
          {/* Data Pemesan */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-4">
            <h2 className="text-[14px] font-semibold text-slate-800">Data Pemesan &amp; Pengantaran</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                label="Nama Customer *"
                placeholder="Nama lengkap penyewa"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                id="bk-name"
              />
              <Input
                label="No. Telepon / WhatsApp *"
                placeholder="08123456789"
                value={customerPhone}
                onChange={(e) => setCustomerPhone(e.target.value)}
                id="bk-phone"
              />
              <div className="sm:col-span-2">
                <Input
                  label="Alamat Pengantaran *"
                  placeholder="Contoh: Bandara Ngurah Rai / Hotel di Seminyak"
                  value={deliveryLocation}
                  onChange={(e) => setDeliveryLocation(e.target.value)}
                  id="bk-location"
                />
              </div>
              <div className="sm:col-span-2">
                <Input
                  label="Link Google Maps (Opsional)"
                  placeholder="https://maps.app.goo.gl/..."
                  value={mapsUrl}
                  onChange={(e) => setMapsUrl(e.target.value)}
                  id="bk-maps"
                />
              </div>
              <div className="sm:col-span-2">
                <Textarea
                  label="Catatan Tambahan (Opsional)"
                  rows={2}
                  placeholder="Catatan khusus dari customer..."
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  id="bk-notes"
                />
              </div>
            </div>
          </div>

          {/* Kendaraan & Jadwal */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-[14px] font-semibold text-slate-800">Kendaraan &amp; Jadwal Sewa</h2>
              {selectedVehicle && (
                <span
                  className={`inline-flex items-center px-2.5 py-1 rounded-full text-[11.5px] font-semibold border ${
                    remainingUnits > 0
                      ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                      : "bg-rose-50 text-rose-700 border-rose-200"
                  }`}
                >
                  {remainingUnits > 0
                    ? `Tersedia (${remainingUnits}/${totalUnits} unit ready)`
                    : `Jadwal bentrok (0/${totalUnits} unit)`}
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-[13px] font-medium text-slate-700 mb-1.5">
                  Pilih Kendaraan *
                </label>
                <select
                  value={isOtherVehicle ? "__other__" : selectedVehicle?.id || ""}
                  onChange={(e) => handleVehicleSelect(e.target.value)}
                  className="w-full px-3 py-2.5 text-[13.5px] border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-400"
                >
                  {vehicles.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.name} ({v.type}) — {formatRupiah(v.pricePerDay)}/hari
                    </option>
                  ))}
                  <option value="__other__">Kendaraan Lain / Cadangan (Input Manual)</option>
                </select>
              </div>

              {!isOtherVehicle && selectedVehicle && (selectedVehicle.plateNumbers || []).length > 0 && (
                <div className="sm:col-span-2">
                  <label className="block text-[12.5px] font-medium text-slate-700 mb-1.5">
                    Pilih Plat Nomor / DK (Terhubung ke Invoice &amp; Agreement)
                  </label>
                  <select
                    value={selectedPlate}
                    onChange={(e) => setSelectedPlate(e.target.value)}
                    className="w-full px-3 py-2.5 text-[13px] font-mono border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-400"
                  >
                    <option value="">-- Pilih DK / Plat Nomor (Opsional) --</option>
                    {selectedVehicle.plateNumbers.map((plate, idx) => (
                      <option key={`${plate}-${idx}`} value={plate}>
                        {plate}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {isOtherVehicle && (
                <div className="sm:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-3 p-3.5 rounded-xl bg-orange-50/50 border border-orange-200">
                  <div>
                    <label className="block text-[12px] font-semibold text-slate-700 mb-1">
                      Nama Kendaraan Lain / Cadangan *
                    </label>
                    <input
                      type="text"
                      required
                      value={vehicleName}
                      onChange={(e) => setVehicleName(e.target.value)}
                      placeholder="Contoh: Toyota Veloz (Unit Cadangan)"
                      className="w-full px-3 py-2 text-[13px] border border-slate-300 rounded-lg bg-white focus:outline-none focus:border-orange-500"
                    />
                  </div>
                  <div>
                    <label className="block text-[12px] font-semibold text-slate-700 mb-1">
                      Plat Nomor / DK (Opsional)
                    </label>
                    <input
                      type="text"
                      value={customPlate}
                      onChange={(e) => setCustomPlate(e.target.value.toUpperCase())}
                      placeholder="Contoh: DK 1234 XX"
                      className="w-full px-3 py-2 text-[13px] font-mono border border-slate-300 rounded-lg bg-white focus:outline-none focus:border-orange-500"
                    />
                  </div>
                  <p className="sm:col-span-2 text-[11px] text-orange-700">
                    Otomatis masuk ke kategori <strong>Kendaraan Lain / Cadangan</strong> di Report &amp; tidak memotong stok armada utama. Masukkan harga harian di kolom <strong>Tarif Harian (Rp)</strong> sebelah kanan.
                  </p>
                </div>
              )}

              <div className="sm:col-span-2">
                <label className="block text-[12.5px] font-medium text-slate-700 mb-1.5">
                  Layanan Sewa
                </label>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => handleModeChange("self_drive")}
                    className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                      serviceMode === "self_drive"
                        ? "border-[#EA580C] bg-orange-50 ring-1 ring-[#EA580C]"
                        : "border-slate-200 bg-white hover:border-slate-300"
                    }`}
                  >
                    <p className="text-[13px] font-bold text-slate-800">Lepas Kunci</p>
                    <p className="text-[11.5px] text-slate-500 mt-0.5">
                      {selectedVehicle?.selfDrivePrice
                        ? `${formatRupiah(selectedVehicle.selfDrivePrice)}/hari`
                        : "Pakai Agreement"}
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleModeChange("with_driver")}
                    className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                      serviceMode === "with_driver"
                        ? "border-[#EA580C] bg-orange-50 ring-1 ring-[#EA580C]"
                        : "border-slate-200 bg-white hover:border-slate-300"
                    }`}
                  >
                    <p className="text-[13px] font-bold text-slate-800">Dengan Driver</p>
                    <p className="text-[11.5px] text-slate-500 mt-0.5">
                      {selectedVehicle?.withDriverPrice
                        ? `${formatRupiah(selectedVehicle.withDriverPrice)}/12 jam (12 jam/hari)`
                        : "12 jam/hari • tanpa Agreement"}
                    </p>
                  </button>
                </div>
                {serviceMode === "with_driver" && (
                  <p className="text-[11.5px] text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2 mt-2">
                    Mode <strong>Dengan Driver</strong> dihitung <strong>12 jam per hari</strong> (jika sewa 2 hari, tetap dihitung 12 jam/hari).
                  </p>
                )}
              </div>

              <div>
                <label className="block text-[12.5px] font-medium text-slate-700 mb-1">
                  Tanggal Pengambilan *
                </label>
                <DatePickerField
                  value={startDate}
                  onChange={(val) => {
                    setStartDate(val);
                    if (serviceMode === "with_driver" && val) {
                      const { time: nextRet, crossesMidnight } = add12HoursToTime(pickupTime || "09:00");
                      setReturnTime(nextRet);
                      if (!endDate || endDate < val) {
                        if (crossesMidnight) {
                          const d = new Date(`${val}T00:00:00`);
                          d.setDate(d.getDate() + 1);
                          setEndDate(d.toISOString().split("T")[0]);
                        } else {
                          setEndDate(val);
                        }
                      }
                    } else if (endDate && val && endDate < val) {
                      setEndDate(val);
                    }
                  }}
                  bookedRanges={bookedRanges}
                  totalUnits={totalUnits}
                  allowPast
                  placeholder="Pilih tanggal mulai"
                />
              </div>
              <Input
                label="Jam Pengambilan"
                type="time"
                value={pickupTime}
                onChange={(e) => {
                  const nextVal = e.target.value || "09:00";
                  setPickupTime(nextVal);
                  if (serviceMode === "with_driver") {
                    setReturnTime(add12HoursToTime(nextVal).time);
                  }
                }}
                id="bk-pickup-time"
              />

              <div>
                <label className="block text-[12.5px] font-medium text-slate-700 mb-1">
                  Tanggal Pengembalian *
                </label>
                <DatePickerField
                  value={endDate}
                  min={startDate || undefined}
                  onChange={setEndDate}
                  bookedRanges={bookedRanges}
                  totalUnits={totalUnits}
                  allowPast
                  placeholder="Pilih tanggal selesai"
                />
              </div>
              <Input
                label="Jam Pengembalian"
                type="time"
                value={returnTime}
                onChange={(e) => setReturnTime(e.target.value || "09:00")}
                id="bk-return-time"
              />
            </div>
          </div>
        </div>

        {/* Right column: Ringkasan & Simpan */}
        <div className="space-y-5">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-4">
            <h2 className="text-[14px] font-semibold text-slate-800">Ringkasan Biaya</h2>

            <CurrencyInput
              label="Tarif Harian (Rp)"
              value={dailyRate}
              onChange={(val) => setDailyRate(val)}
            />

            <div className="space-y-2 pt-2 border-t border-slate-100 text-[13px]">
              <div className="flex justify-between text-slate-500">
                <span>Durasi Sewa</span>
                <span className="font-semibold text-slate-800">
                  {serviceMode === "with_driver"
                    ? `${durationDays} hari (${durationDays * 12} jam • 12 jam/hari)`
                    : `${durationDays} hari`}
                </span>
              </div>
              {overtime.overtimeFee > 0 && (
                <>
                  <div className="flex justify-between text-slate-500">
                    <span>Biaya Sewa Dasar</span>
                    <span className="font-medium text-slate-700">{formatRupiah(baseTotal)}</span>
                  </div>
                  <div className="rounded-xl bg-rose-50 border border-rose-200 p-2.5 space-y-0.5">
                    <div className="flex justify-between text-[12.5px] font-semibold text-rose-700">
                      <span>Tambahan Waktu ({overtime.extraHours} jam)</span>
                      <span>+{formatRupiah(overtime.overtimeFee)}</span>
                    </div>
                    <p className="text-[11px] text-rose-600 leading-snug">
                      Jam kembali ({returnTime}) melebihi jam {overtime.expectedReturnTime} ({overtime.breakdownText}).
                    </p>
                  </div>
                </>
              )}
              <div className="flex justify-between pt-2 border-t border-slate-100">
                <span className="font-bold text-slate-800">Estimasi Total</span>
                <span className="text-[16px] font-bold text-[#EA580C]">
                  {formatRupiah(totalPrice)}
                </span>
              </div>
            </div>

            {!isEdit && (
              <label className="flex items-start gap-2.5 p-3 rounded-xl bg-emerald-50/70 border border-emerald-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={autoApprove}
                  onChange={(e) => setAutoApprove(e.target.checked)}
                  className="mt-0.5 rounded border-emerald-400 text-emerald-600 focus:ring-emerald-500"
                />
                <div className="text-[12px]">
                  <p className="font-semibold text-emerald-800 flex items-center gap-1">
                    <CheckCircle2 size={13} />
                    Langsung ACC &amp; Buat Invoice
                  </p>
                  <p className="text-emerald-700/80 mt-0.5">
                    Otomatis membuat Invoice &amp; masuk antrean Agreement.
                  </p>
                </div>
              </label>
            )}
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-2.5">
            <Button
              type="submit"
              className="w-full"
              loading={saving}
              icon={isEdit ? <Save size={15} /> : <CalendarCheck size={15} />}
            >
              {isEdit ? "Simpan Perubahan" : "Simpan Booking"}
            </Button>
            <Link href="/admin/bookings" className="block">
              <Button type="button" variant="outline" className="w-full">
                Batal
              </Button>
            </Link>
          </div>
        </div>
      </div>
    </form>
  );
}
