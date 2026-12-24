"use client";

import Link from "next/link";
import { ArrowRight, Car, Headphones, ShieldCheck, Users } from "lucide-react";
import { PublicFooter, PublicNavbar } from "@/components/PublicShell";
import { useLanguage } from "@/components/LanguageProvider";
import type { GalleryItem } from "@/lib/admin-data";
import AboutGalleryClient from "./AboutGalleryClient";

export default function AboutClient({
  galleryItems,
}: {
  galleryItems: GalleryItem[];
}) {
  const { lang } = useLanguage();
  const isId = lang === "id";

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF9F6] text-[#1C1917] font-[family-name:var(--font-be-vietnam)] antialiased">
      <PublicNavbar active="about" />

      <main className="flex-1">
        {/* Hero Header (Matched with Kendaraan & Destinasi, using heroabout.jpeg) */}
        <section className="relative bg-[#FAF9F6] overflow-hidden">
          <div className="absolute inset-0 pointer-events-none overflow-hidden">
            <img
              src="/images/heroabout1.jpeg"
              alt="About Desaka Bali"
              className="w-full h-full object-cover object-center md:object-right"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-[#FAF9F6]/95 from-25% via-[#FAF9F6]/75 via-55% to-transparent to-85%" />
            <div className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-[#FAF9F6] to-transparent" />
          </div>
          <div className="relative z-10 max-w-[1480px] mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
            <div className="max-w-3xl space-y-3">
              <span className="inline-block text-[12px] leading-[16px] font-semibold uppercase tracking-[0.12em] text-[#B45309]">
                {isId ? "TENTANG DESAKA BALI" : "ABOUT DESAKA BALI"}
              </span>
              <h1 className="font-[family-name:var(--font-plus-jakarta)] text-[34px] sm:text-[44px] leading-[1.12] tracking-[-0.6px] font-extrabold text-[#1C1917]">
                {isId ? (
                  <>
                    Partner Perjalanan &amp; Sewa Kendaraan di{" "}
                    <span className="text-[#EA580C]">Bali</span>
                  </>
                ) : (
                  <>
                    Your Trusted Travel &amp; Vehicle Rental Partner in{" "}
                    <span className="text-[#EA580C]">Bali</span>
                  </>
                )}
              </h1>
              <p className="text-[16px] leading-[26px] text-[#57534E] max-w-2xl">
                <strong className="text-[#1C1917]">Desaka Bali</strong>{" "}
                {isId
                  ? "hadir untuk memastikan liburan dan perjalanan bisnis Anda di Pulau Dewata berjalan nyaman, aman, dan bebas repot. Mulai dari sewa mobil & motor lepas kunci, layanan dengan driver lokal berpengalaman (12 jam/hari), hingga paket wisata privat dan akomodasi pilihan."
                  : "is here to make your holiday and business trips across the Island of Gods seamless, safe, and memorable. From self-drive car & scooter rentals and experienced local drivers (12 hrs/day) to private tour packages and curated stays."}
              </p>
              <div className="flex flex-wrap items-center gap-3 pt-3">
                <Link
                  href="/kendaraan"
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#EA580C] hover:bg-[#C2410C] text-white text-[13.5px] font-semibold transition-colors"
                >
                  {isId ? "Lihat Armada Kami" : "Explore Our Fleet"}
                  <ArrowRight className="w-4 h-4" />
                </Link>
                <Link
                  href="/destinasi"
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl border border-[#E7E5E4] bg-white hover:bg-[#FAF1E4] text-[#1C1917] text-[13.5px] font-semibold transition-colors"
                >
                  {isId ? "Jelajahi Paket Tour" : "Explore Tour Packages"}
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* Service Highlights */}
        <section className="py-10 lg:py-12 border-b border-[#E7E5E4]/60">
          <div className="max-w-[1480px] mx-auto px-4 sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-white rounded-2xl border border-[#E7E5E4]/80 p-5 shadow-sm space-y-2.5">
                <div className="w-10 h-10 rounded-xl bg-orange-50 text-[#EA580C] flex items-center justify-center">
                  <Car className="w-5 h-5" />
                </div>
                <h2 className="font-[family-name:var(--font-plus-jakarta)] text-[15.5px] font-bold text-[#1C1917]">
                  {isId ? "Unit Terawat & Bersih" : "Clean & Well-Maintained Fleet"}
                </h2>
                <p className="text-[13px] leading-relaxed text-[#57534E]">
                  {isId
                    ? "Setiap kendaraan rutin diservis, bersih, wangi, dan siap diantar langsung ke bandara atau hotel Anda."
                    : "Every vehicle is regularly serviced, sanitized, and ready for direct delivery to the airport or your hotel."}
                </p>
              </div>

              <div className="bg-white rounded-2xl border border-[#E7E5E4]/80 p-5 shadow-sm space-y-2.5">
                <div className="w-10 h-10 rounded-xl bg-emerald-50 text-[#15803D] flex items-center justify-center">
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <h2 className="font-[family-name:var(--font-plus-jakarta)] text-[15.5px] font-bold text-[#1C1917]">
                  {isId ? "Harga Jelas & Transparan" : "Clear & Transparent Pricing"}
                </h2>
                <p className="text-[13px] leading-relaxed text-[#57534E]">
                  {isId
                    ? "Tanpa biaya tersembunyi. Tersedia opsi lepas kunci 24 jam atau dengan driver 12 jam/hari."
                    : "No hidden fees. Flexible 24-hour self-drive rentals or 12-hour/day chauffeur-driven options."}
                </p>
              </div>

              <div className="bg-white rounded-2xl border border-[#E7E5E4]/80 p-5 shadow-sm space-y-2.5">
                <div className="w-10 h-10 rounded-xl bg-amber-50 text-[#B45309] flex items-center justify-center">
                  <Users className="w-5 h-5" />
                </div>
                <h2 className="font-[family-name:var(--font-plus-jakarta)] text-[15.5px] font-bold text-[#1C1917]">
                  {isId ? "Driver & Guide Lokal" : "Experienced Local Drivers"}
                </h2>
                <p className="text-[13px] leading-relaxed text-[#57534E]">
                  {isId
                    ? "Ramah, tepat waktu, hafal rute wisata terbaik Bali, dan siap membantu dokumentasi perjalanan Anda."
                    : "Friendly, punctual, knowledgeable about Bali's best routes, and happy to help capture your trip moments."}
                </p>
              </div>

              <div className="bg-white rounded-2xl border border-[#E7E5E4]/80 p-5 shadow-sm space-y-2.5">
                <div className="w-10 h-10 rounded-xl bg-sky-50 text-sky-600 flex items-center justify-center">
                  <Headphones className="w-5 h-5" />
                </div>
                <h2 className="font-[family-name:var(--font-plus-jakarta)] text-[15.5px] font-bold text-[#1C1917]">
                  {isId ? "Support Cepat via WhatsApp" : "Fast WhatsApp Support"}
                </h2>
                <p className="text-[13px] leading-relaxed text-[#57534E]">
                  {isId
                    ? "Konfirmasi jadwal cepat, fleksibel untuk perubahan rute, dan siap membantu kebutuhan mendadak."
                    : "Quick booking confirmation, flexible itinerary changes, and responsive assistance throughout your stay."}
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Galeri Aktivitas & Trip Sebelumnya */}
        <section className="py-12 lg:py-16">
          <div className="max-w-[1480px] mx-auto px-4 sm:px-6 lg:px-8 space-y-7">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
              <div>
                <p className="text-[11.5px] font-bold tracking-[0.08em] uppercase text-[#B45309]">
                  {isId ? "GALERI AKTIVITAS & TRIP" : "ACTIVITY & TRIP GALLERY"}
                </p>
                <h2 className="font-[family-name:var(--font-plus-jakarta)] text-[26px] sm:text-[30px] font-bold text-[#1C1917] mt-1">
                  {isId ? "Dokumentasi Perjalanan Bersama Desaka" : "Travel Moments with Desaka"}
                </h2>
                <p className="text-[14px] text-[#57534E] mt-1">
                  {isId
                    ? "Momen perjalanan, pengantaran armada, dan destinasi yang telah kami tangani bersama tamu Desaka."
                    : "Highlights from our past tours, fleet deliveries, and unforgettable guest journeys across Bali."}
                </p>
              </div>
              <Link
                href="/galeri"
                className="inline-flex items-center gap-1.5 text-[13.5px] font-semibold text-[#C2410C] hover:underline shrink-0"
              >
                {isId ? "Buka Halaman Galeri" : "Open Full Gallery"}
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>

            <AboutGalleryClient items={galleryItems} />
          </div>
        </section>
      </main>

      <PublicFooter />
    </div>
  );
}
