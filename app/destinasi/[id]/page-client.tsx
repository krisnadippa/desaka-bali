"use client";

import Link from "next/link";
import { useState } from "react";
import {
  ArrowLeft,
  Check,
  Clock,
  MapPin,
  MessageCircle,
  Sparkles,
  Users,
} from "lucide-react";
import { PublicFooter, PublicNavbar } from "@/components/PublicShell";
import DatePickerField from "@/components/DatePickerField";
import { formatRupiah, type TourPackage } from "@/lib/admin-data";

function getPackageImages(pkg: TourPackage): string[] {
  if (!pkg.imageUrl) return ["/images/destinasi.jpg"];
  const urls = pkg.imageUrl
    .split(",")
    .map((u) => u.trim())
    .filter(Boolean);
  return urls.length > 0 ? urls : ["/images/destinasi.jpg"];
}

function getDiscountedPrice(price: number, discount?: number): number {
  const pct = Number(discount || 0);
  if (pct > 0 && pct <= 100) {
    return Math.round(price * (1 - pct / 100));
  }
  return price;
}

export default function DestinasiDetailClient({ pkg }: { pkg: TourPackage }) {
  const images = getPackageImages(pkg);
  const [activeImageIdx, setActiveImageIdx] = useState(0);
  const [bookingDate, setBookingDate] = useState("");
  const [bookingGuests, setBookingGuests] = useState(2);

  const hasDiscount = Number(pkg.discount || 0) > 0;
  const finalPrice = getDiscountedPrice(pkg.price, pkg.discount);
  const estimatedTotal = finalPrice * Math.max(1, bookingGuests);

  const handleWhatsAppBooking = () => {
    const lines = [
      `Halo Admin *Desaka Bali*,`,
      `Saya tertarik memesan paket wisata berikut:`,
      ``,
      `*Detail Paket Wisata*`,
      `• Paket: ${pkg.name}`,
      `• Lokasi: ${pkg.location}`,
      `• Durasi: ${pkg.duration}`,
      bookingDate ? `• Tanggal Keberangkatan: ${bookingDate}` : null,
      `• Jumlah Peserta: ${bookingGuests} orang`,
      ``,
      `*Estimasi Biaya*`,
      `• Harga / pax: ${formatRupiah(finalPrice)}`,
      `• Estimasi Total: ${formatRupiah(estimatedTotal)}`,
      ``,
      `Mohon informasi ketersediaan & langkah selanjutnya. Terima kasih!`,
    ].filter((line) => line !== null);

    window.open(
      `https://wa.me/6281339711438?text=${encodeURIComponent(lines.join("\n"))}`,
      "_blank",
      "noopener,noreferrer"
    );
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF9F6] text-[#1C1917] font-[family-name:var(--font-be-vietnam)] antialiased">
      <PublicNavbar active="destinasi" />

      <main className="flex-1 py-8 lg:py-12">
        <div className="max-w-[1480px] mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
          {/* Breadcrumb */}
          <Link
            href="/destinasi"
            className="inline-flex items-center gap-2 text-[13.5px] font-semibold text-[#57534E] hover:text-[#C2410C] transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Kembali ke Daftar Destinasi</span>
          </Link>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Left: Gallery & Details */}
            <div className="lg:col-span-8 space-y-6">
              {/* Photo Gallery */}
              <div className="rounded-2xl overflow-hidden border border-[#E7E5E4] bg-white shadow-sm">
                <div className="relative h-[300px] sm:h-[420px] bg-[#FEF9EC]">
                  <img
                    src={images[activeImageIdx] || images[0]}
                    alt={pkg.name}
                    className="w-full h-full object-cover"
                  />
                  {hasDiscount && (
                    <span className="absolute top-4 left-4 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#EA580C] text-white text-[12px] font-bold shadow">
                      <Sparkles className="w-3.5 h-3.5" />
                      Save {pkg.discount}%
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
                          alt={`${pkg.name} ${idx + 1}`}
                          className="w-full h-full object-cover"
                        />
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Package Overview */}
              <div className="rounded-2xl border border-[#E7E5E4] bg-white p-6 sm:p-8 shadow-sm space-y-6">
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-3 text-[13px] font-semibold text-[#B45309]">
                    <span className="inline-flex items-center gap-1.5">
                      <MapPin className="w-4 h-4 text-[#C2410C]" />
                      {pkg.location}
                    </span>
                    <span>•</span>
                    <span className="inline-flex items-center gap-1.5">
                      <Clock className="w-4 h-4 text-[#B45309]" />
                      {pkg.duration}
                    </span>
                  </div>
                  <h1 className="font-[family-name:var(--font-plus-jakarta)] text-[26px] sm:text-[34px] leading-[1.15] font-extrabold text-[#1C1917]">
                    {pkg.name}
                  </h1>
                </div>

                <div className="space-y-2">
                  <h2 className="text-[14px] font-bold uppercase tracking-wider text-[#57534E]">
                    Deskripsi Paket
                  </h2>
                  <p className="text-[15px] leading-[24px] text-[#57534E] whitespace-pre-line">
                    {pkg.description}
                  </p>
                </div>

                {pkg.facilities?.length > 0 && (
                  <div className="pt-4 border-t border-[#E7E5E4]/60 space-y-3">
                    <h2 className="text-[14px] font-bold uppercase tracking-wider text-[#57534E]">
                      Fasilitas Termasuk
                    </h2>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {pkg.facilities.map((fac, idx) => (
                        <div
                          key={idx}
                          className="flex items-center gap-2.5 text-[14px] text-[#1C1917] bg-[#FAF9F6] px-3.5 py-2.5 rounded-xl border border-[#E7E5E4]/70"
                        >
                          <Check className="w-4 h-4 text-[#15803D] shrink-0" />
                          <span>{fac}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Right: Sticky Booking Card */}
            <aside className="lg:col-span-4 lg:sticky lg:top-24">
              <div className="rounded-2xl border border-[#E7E5E4] bg-white p-6 shadow-md space-y-5">
                <div className="pb-4 border-b border-[#E7E5E4]/70">
                  <span className="text-[12px] font-medium text-[#57534E]">
                    Mulai dari
                  </span>
                  <div className="flex items-baseline gap-2 mt-0.5">
                    <span className="font-[family-name:var(--font-plus-jakarta)] text-[26px] font-extrabold text-[#C2410C] tabular-nums">
                      {formatRupiah(finalPrice)}
                    </span>
                    <span className="text-[13px] text-[#57534E]">/ pax</span>
                  </div>
                  {hasDiscount && (
                    <div className="text-[12.5px] text-[#A8A29E] line-through tabular-nums">
                      {formatRupiah(pkg.price)}
                    </div>
                  )}
                </div>

                <div className="space-y-3.5">
                  <div className="flex flex-col gap-1.5">
                    <span className="text-[12.5px] font-semibold text-[#1C1917]">
                      Tanggal Keberangkatan
                    </span>
                    <DatePickerField
                      value={bookingDate}
                      onChange={setBookingDate}
                      placeholder="Pilih tanggal berangkat"
                    />
                  </div>

                  <label className="flex flex-col gap-1.5">
                    <span className="text-[12.5px] font-semibold text-[#1C1917]">
                      Jumlah Peserta (Pax)
                    </span>
                    <div className="relative">
                      <Users className="w-4 h-4 text-[#A8A29E] absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="number"
                        min={1}
                        value={bookingGuests}
                        onChange={(e) =>
                          setBookingGuests(Math.max(1, Number(e.target.value) || 1))
                        }
                        className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-[#E7E5E4] text-[14px] focus:outline-none focus:border-[#C2410C]"
                      />
                    </div>
                  </label>
                </div>

                <div className="rounded-xl bg-[#FAF9F6] border border-[#E7E5E4]/80 p-3.5 flex items-center justify-between">
                  <span className="text-[13px] text-[#57534E]">
                    Estimasi Total ({bookingGuests} pax)
                  </span>
                  <span className="font-[family-name:var(--font-plus-jakarta)] text-[16px] font-bold text-[#1C1917] tabular-nums">
                    {formatRupiah(estimatedTotal)}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={handleWhatsAppBooking}
                  className="w-full inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-[#C2410C] text-white text-[14px] font-semibold hover:bg-[#9A3412] transition-colors cursor-pointer shadow-sm"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>Book Package via WhatsApp</span>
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
