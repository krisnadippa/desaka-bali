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

function parsePriceRules(
  raw: TourPackage["priceRules"]
): { minParticipants: number; price: number }[] {
  if (!raw) return [];
  try {
    const arr = typeof raw === "string" ? JSON.parse(raw) : raw;
    if (!Array.isArray(arr)) return [];
    return arr
      .map((r: any) => ({
        minParticipants: Math.max(1, Number(r?.minParticipants || 0)),
        price: Math.max(0, Number(r?.price || 0)),
      }))
      .filter((r) => r.minParticipants > 0 && r.price > 0)
      .sort((a, b) => a.minParticipants - b.minParticipants);
  } catch {
    return [];
  }
}

export default function DestinasiDetailClient({
  pkg,
  relatedPackages = [],
}: {
  pkg: TourPackage;
  relatedPackages?: TourPackage[];
}) {
  const images = getPackageImages(pkg);
  const [activeImageIdx, setActiveImageIdx] = useState(0);
  const [bookingDate, setBookingDate] = useState("");
  const [bookingGuests, setBookingGuests] = useState(2);

  const rules = parsePriceRules(pkg.priceRules);
  const matchedRule = [...rules]
    .sort((a, b) => b.minParticipants - a.minParticipants)
    .find((r) => bookingGuests >= r.minParticipants);

  const hasDiscount = Number(pkg.discount || 0) > 0;
  const activeRawPrice = matchedRule ? matchedRule.price : pkg.price;
  const finalPrice = getDiscountedPrice(activeRawPrice, pkg.discount);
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
      `• Harga / pax: ${formatRupiah(finalPrice)}${matchedRule ? ` (Harga Group ${matchedRule.minParticipants}+ orang)` : ""}`,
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
                <div className="relative aspect-[4/3] max-h-[520px] w-full bg-[#FEF9EC]">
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
                      {formatRupiah(activeRawPrice)}
                    </div>
                  )}
                  {matchedRule && (
                    <div className="mt-2 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-[11.5px] font-semibold">
                      <Check className="w-3.5 h-3.5" />
                      Harga Hemat {matchedRule.minParticipants} Orang ke Atas Aktif
                    </div>
                  )}
                </div>

                {rules.length > 0 && (
                  <div className="space-y-2">
                    <p className="text-[12px] font-semibold text-[#1C1917]">
                      Pilihan Harga Berdasarkan Jumlah Peserta
                    </p>
                    <div className="grid grid-cols-1 gap-2">
                      {rules[0].minParticipants > 1 && (
                        <button
                          type="button"
                          onClick={() => setBookingGuests(1)}
                          className={`flex items-center justify-between px-3.5 py-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                            !matchedRule
                              ? "border-[#EA580C] bg-orange-50/70 ring-1 ring-[#EA580C]/30"
                              : "border-[#E7E5E4] bg-[#FAF9F6] hover:border-[#C2410C]/40"
                          }`}
                        >
                          <div>
                            <p className="text-[12.5px] font-bold text-[#1C1917]">
                              1 – {rules[0].minParticipants - 1} Orang
                            </p>
                            <p className="text-[11px] text-[#57534E]">Harga normal</p>
                          </div>
                          <span className="text-[13px] font-bold text-[#1C1917] tabular-nums">
                            {formatRupiah(getDiscountedPrice(pkg.price, pkg.discount))}
                            <span className="text-[11px] font-normal text-[#57534E]"> /org</span>
                          </span>
                        </button>
                      )}
                      {rules.map((r) => {
                        const isActiveTier =
                          matchedRule?.minParticipants === r.minParticipants;
                        const tierPrice = getDiscountedPrice(r.price, pkg.discount);
                        return (
                          <button
                            key={r.minParticipants}
                            type="button"
                            onClick={() =>
                              setBookingGuests((prev) =>
                                prev >= r.minParticipants ? prev : r.minParticipants
                              )
                            }
                            className={`flex items-center justify-between px-3.5 py-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                              isActiveTier
                                ? "border-[#EA580C] bg-orange-50/80 ring-1 ring-[#EA580C]/30"
                                : "border-[#E7E5E4] bg-[#FAF9F6] hover:border-[#C2410C]/40"
                            }`}
                          >
                            <div>
                              <div className="flex items-center gap-1.5">
                                <p className="text-[12.5px] font-bold text-[#1C1917]">
                                  {r.minParticipants} Orang ke Atas
                                </p>
                                <span className="px-1.5 py-0.5 rounded-full bg-emerald-100 text-emerald-700 text-[10px] font-bold">
                                  Lebih Hemat
                                </span>
                              </div>
                              <p className="text-[11px] text-[#57534E]">
                                Berlaku mulai {r.minParticipants} peserta
                              </p>
                            </div>
                            <span className="text-[13px] font-bold text-[#C2410C] tabular-nums">
                              {formatRupiah(tierPrice)}
                              <span className="text-[11px] font-normal text-[#57534E]"> /org</span>
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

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

          {relatedPackages.length > 0 && (
            <section className="mt-14 pt-10 border-t border-[#E7E5E4]">
              <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#C2410C] mb-1">
                    Rekomendasi Lainnya
                  </p>
                  <h2 className="font-[family-name:var(--font-plus-jakarta)] text-[22px] sm:text-[26px] font-bold tracking-[-0.02em] text-[#1C1917]">
                    Destinasi &amp; Paket Serupa
                  </h2>
                </div>
                <Link
                  href="/destinasi"
                  className="text-[13px] font-semibold text-[#C2410C] hover:text-[#9A3412] transition-colors"
                >
                  Lihat Semua Destinasi →
                </Link>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                {relatedPackages.map((item) => {
                  const thumb = getPackageImages(item)[0] || "/images/hero-bg.png";
                  return (
                    <Link
                      key={item.id}
                      href={`/destinasi/${item.id}`}
                      className="group bg-white rounded-2xl border border-[#E7E5E4] overflow-hidden shadow-xs hover:shadow-md hover:border-[#C2410C]/40 transition-all flex flex-col"
                    >
                      <div className="relative aspect-[4/3] bg-[#F5F5F4] overflow-hidden">
                        <img
                          src={thumb}
                          alt={item.name}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                        />
                        {item.location && (
                          <span className="absolute top-3 left-3 inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/95 backdrop-blur-xs text-[11px] font-semibold text-[#1C1917] shadow-xs">
                            <MapPin className="w-3 h-3 text-[#C2410C]" />
                            {item.location}
                          </span>
                        )}
                      </div>
                      <div className="p-4 flex flex-col flex-1 justify-between gap-3">
                        <div>
                          <p className="text-[11px] font-medium text-[#78716C] flex items-center gap-1 mb-1">
                            <Clock className="w-3 h-3" />
                            {item.duration}
                          </p>
                          <h3 className="font-[family-name:var(--font-plus-jakarta)] text-[15px] font-bold text-[#1C1917] group-hover:text-[#C2410C] transition-colors line-clamp-2">
                            {item.name}
                          </h3>
                        </div>
                        <div className="pt-2.5 border-t border-[#F5F5F4] flex items-baseline justify-between">
                          <span className="text-[11px] text-[#78716C]">Mulai dari</span>
                          <span className="font-[family-name:var(--font-plus-jakarta)] text-[15px] font-bold text-[#C2410C] tabular-nums">
                            {formatRupiah(item.price)}
                            <span className="text-[11px] font-normal text-[#78716C]"> /pax</span>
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
