"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import { type BookedDateRange, getMinRemainingInRange } from "@/lib/rental-availability";
import {
  ArrowRight,
  Car,
  Check,
  MapPin,
  Menu,
  MessageCircle,
  Navigation,
  Search,
  Sparkles,
  Users,
  X,
} from "lucide-react";
import { formatRupiah, type Vehicle } from "@/lib/admin-data";
import { getVehicleDisplaySummary } from "@/lib/vehicle-meta";
import { LanguageSwitcher, useLanguage } from "@/components/LanguageProvider";

const VEHICLE_TYPES = ["All", "Car", "Mini Bus", "Bus", "Motorcycle"];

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

function normalizeVehicleType(raw: string | undefined | null): string {
  if (!raw) return "Car";
  const lower = raw.toLowerCase();
  if (lower.includes("mini bus")) return "Mini Bus";
  if (lower.includes("bus")) return "Bus";
  if (lower.includes("motor") || lower.includes("bike") || lower.includes("scooter")) {
    return "Motorcycle";
  }
  if (lower.includes("car")) return "Car";
  return raw;
}

function mapQueryVehicleType(raw: string | null): string {
  if (!raw) return "All";
  const lower = raw.toLowerCase();
  if (lower.includes("mini bus")) return "Mini Bus";
  if (lower.includes("bus")) return "Bus";
  if (lower.includes("motor") || lower.includes("bike") || lower.includes("scooter")) {
    return "Motorcycle";
  }
  if (lower.includes("car")) return "Car";
  return "All";
}

export default function KendaraanClient({
  initialVehicles,
  bookedRangesByVehicleId = {},
}: {
  initialVehicles: Vehicle[];
  bookedRangesByVehicleId?: Record<string, BookedDateRange[]>;
}) {
  const searchParams = useSearchParams();
  const { lang } = useLanguage();
  const isId = lang === "id";
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [selectedType, setSelectedType] = useState(() =>
    mapQueryVehicleType(searchParams.get("type"))
  );
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedVehicle, setSelectedVehicle] = useState<Vehicle | null>(null);
  const [startDate, setStartDate] = useState(() => searchParams.get("start") || "");
  const [endDate, setEndDate] = useState(() => searchParams.get("end") || "");

  const filteredVehicles = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const typeRank = (t?: string) => {
      const n = normalizeVehicleType(t);
      if (n === "Car") return 0;
      if (n === "Mini Bus") return 1;
      if (n === "Bus") return 2;
      if (n === "Motorcycle") return 3;
      return 4;
    };
    return initialVehicles
      .filter((veh) => {
        const normalizedType = normalizeVehicleType(veh.type);
        const matchesType = selectedType === "All" || normalizedType === selectedType;
        const matchesQuery =
          !q ||
          veh.name.toLowerCase().includes(q) ||
          veh.brand.toLowerCase().includes(q) ||
          veh.type.toLowerCase().includes(q) ||
          normalizedType.toLowerCase().includes(q) ||
          (veh.locations || []).some((l) => l.toLowerCase().includes(q));
        return matchesType && matchesQuery;
      })
      .sort((a, b) => typeRank(a.type) - typeRank(b.type));
  }, [initialVehicles, selectedType, searchQuery]);

  const handleOpenDetail = (veh: Vehicle) => {
    setSelectedVehicle(veh);
    setStartDate("");
    setEndDate("");
  };

  const handleWhatsAppBooking = (veh: Vehicle) => {
    const finalPrice = getDiscountedPrice(veh.pricePerDay, veh.discount);
    const lines = [
      `Halo Desaka, saya ingin menyewa kendaraan:`,
      `• Kendaraan: ${veh.name} (${veh.type})`,
      `• Kapasitas: ${veh.capacity} orang`,
      `• Opsi: ${veh.driverIncluded ? "Dengan Driver (12 jam/hari)" : "Lepas Kunci / Self Drive"}`,
      `• Tarif/${veh.driverIncluded ? "12 Jam" : "Hari"}: ${formatRupiah(finalPrice)}`,
      startDate ? `• Tanggal Mulai: ${startDate}` : null,
      endDate ? `• Tanggal Selesai: ${endDate}` : null,
    ].filter(Boolean);

    window.open(
      `https://wa.me/6281339711438?text=${encodeURIComponent(lines.join("\n"))}`,
      "_blank",
      "noopener,noreferrer"
    );
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF9F6] text-[#1C1917] font-[family-name:var(--font-be-vietnam)] antialiased">
      {/* Top Navigation Bar (Matched with Home) */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-[#E7E5E4]/40">
        <div className="max-w-[1480px] mx-auto px-4 sm:px-6 lg:px-8 h-[72px] flex items-center justify-between gap-6">
          <Link href="/" className="inline-flex items-center gap-3 shrink-0">
            <img
              src="/images/logobaru.png"
              alt="Desaka"
              className="w-12 h-12 sm:w-14 sm:h-14 rounded-full object-contain shrink-0 block"
            />
            <span className="font-[family-name:var(--font-plus-jakarta)] text-[24px] leading-none tracking-[-0.3px] font-bold text-[#EA580C] flex items-center">
              Desaka
            </span>
          </Link>

          <nav aria-label="Main navigation" className="hidden md:flex items-center gap-6">
            <Link
              href="/"
              className="text-[14px] leading-[20px] font-normal text-[#57534E] hover:text-[#C2410C] transition-colors duration-150"
            >
              Home
            </Link>
            <Link
              href="/destinasi"
              className="text-[14px] leading-[20px] font-normal text-[#57534E] hover:text-[#C2410C] transition-colors duration-150"
            >
              Destinations
            </Link>
            <Link
              href="/kendaraan"
              className="text-[14px] leading-[20px] font-semibold text-[#C2410C] transition-colors duration-150"
            >
              {isId ? "Sewa Kendaraan" : "Car Rental"}
            </Link>
            <Link
              href="/about"
              className="text-[14px] leading-[20px] font-normal text-[#57534E] hover:text-[#C2410C] transition-colors duration-150"
            >
              {isId ? "Tentang Kami" : "About Us"}
            </Link>
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <LanguageSwitcher className="hidden sm:inline-flex" />
            <Link
              href="/about"
              className="hidden sm:inline-flex items-center justify-center gap-2 px-6 py-2 min-h-[40px] rounded bg-[#C2410C] text-white text-[14px] leading-[20px] font-semibold hover:opacity-95 transition-opacity duration-150"
            >
              {isId ? "Kontak" : "Contact"}
            </Link>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-label="Toggle navigation menu"
              className="md:hidden inline-flex items-center justify-center w-10 h-10 rounded border border-[#E7E5E4] text-[#1C1917] hover:bg-[#FEF9EC]"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <div className="md:hidden border-t border-[#E7E5E4]/50 bg-white px-6 py-4 flex flex-col gap-2">
            <Link href="/" onClick={() => setMobileMenuOpen(false)} className="py-1.5 text-[14px] text-[#57534E]">
              Home
            </Link>
            <Link href="/destinasi" onClick={() => setMobileMenuOpen(false)} className="py-1.5 text-[14px] text-[#57534E]">
              Destinations
            </Link>
            <Link href="/kendaraan" onClick={() => setMobileMenuOpen(false)} className="py-1.5 text-[14px] font-semibold text-[#C2410C]">
              Car Rental
            </Link>
            <Link href="/about" onClick={() => setMobileMenuOpen(false)} className="py-1.5 text-[14px] text-[#57534E]">
              About Us
            </Link>
            <Link
              href="/about"
              onClick={() => setMobileMenuOpen(false)}
              className="mt-1 inline-flex items-center justify-center px-6 py-2 min-h-[40px] rounded bg-[#C2410C] text-white text-[14px] font-semibold"
            >
              Contact
            </Link>
          </div>
        )}
      </header>

      <main className="flex-1">
        {/* Hero Header */}
        <section className="relative bg-[#FAF9F6] overflow-hidden">
          <div className="absolute inset-0 pointer-events-none overflow-hidden">
            <img
              src="/images/heromobil.jpeg"
              alt="Desaka Car Rental Fleet"
              className="w-full h-full object-cover object-center md:object-right"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-[#FAF9F6]/95 from-25% via-[#FAF9F6]/75 via-55% to-transparent to-85%" />
            <div className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-[#FAF9F6] to-transparent" />
          </div>
          <div className="relative z-10 max-w-[1480px] mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
            <div className="max-w-2xl space-y-3">
              <span className="inline-block text-[12px] leading-[16px] font-semibold uppercase tracking-[0.12em] text-[#B45309]">
                {isId ? "ARMADA TERPERCAYA & SEWA KENDARAAN" : "TRUSTED FLEET & CAR RENTAL"}
              </span>
              <h1 className="font-[family-name:var(--font-plus-jakarta)] text-[34px] sm:text-[44px] leading-[1.12] tracking-[-0.6px] font-extrabold text-[#1C1917]">
                {isId ? (
                  <>
                    Perjalanan Nyaman untuk Setiap <span className="text-[#EA580C]">Destinasi</span>
                  </>
                ) : (
                  <>
                    Comfortable Rides for Every <span className="text-[#EA580C]">Journey</span>
                  </>
                )}
              </h1>
              <p className="text-[16px] leading-[24px] text-[#57534E] max-w-xl">
                {isId
                  ? "MPV, minibus, bus wisata, dan motor terawat tersedia untuk lepas kunci (24 jam) maupun dengan driver (12 jam/hari)."
                  : "Well-maintained MPVs, minibuses, tour buses, and motorcycles available for self-drive (24 hrs) or with an experienced driver (12 hrs/day)."}
              </p>
            </div>
          </div>
        </section>

        {/* Vehicle Type Filter Pills + Search Box (Below Hero) */}
        <section className="pt-6 pb-2 bg-[#FAF9F6]">
          <div className="max-w-[1480px] mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-2">
                {VEHICLE_TYPES.map((type) => {
                  const active = selectedType === type;
                  return (
                    <button
                      key={type}
                      type="button"
                      onClick={() => setSelectedType(type)}
                      className={`px-4 py-2 rounded-full text-[13px] font-semibold transition-colors cursor-pointer ${
                        active
                          ? "bg-[#1C1917] text-white"
                          : "bg-white text-[#57534E] border border-[#E7E5E4] hover:border-[#C2410C] hover:text-[#C2410C]"
                      }`}
                    >
                      {type}
                    </button>
                  );
                })}
              </div>

              <div className="w-full lg:w-[300px] shrink-0">
                <div className="relative">
                  <Search className="w-4 h-4 text-[#A8A29E] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search car, brand, or city..."
                    className="w-full pl-10 pr-4 py-2.5 rounded-full border border-[#E7E5E4] bg-white text-[13.5px] text-[#1C1917] placeholder:text-[#A8A29E] focus:outline-none focus:border-[#C2410C] transition-colors"
                  />
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Vehicles Grid */}
        <section className="py-8">
          <div className="max-w-[1480px] mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex items-center justify-between mb-6">
              <p className="text-[14px] text-[#57534E]">
                Showing <strong className="text-[#1C1917]">{filteredVehicles.length}</strong> available vehicles
              </p>
              <Link
                href="/destinasi"
                className="inline-flex items-center gap-1.5 text-[13.5px] font-semibold text-[#C2410C] hover:underline"
              >
                <span>Looking for tour packages?</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>

            {filteredVehicles.length === 0 ? (
              <div className="rounded-2xl border border-[#E7E5E4] bg-white p-12 text-center">
                <p className="text-[16px] font-semibold text-[#1C1917]">
                  No vehicles match your filter
                </p>
                <p className="text-[14px] text-[#57534E] mt-1">
                  Try another vehicle category or clear your search keyword.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedType("All");
                    setSearchQuery("");
                  }}
                  className="mt-4 px-5 py-2.5 rounded-lg bg-[#C2410C] text-white text-[13px] font-semibold cursor-pointer"
                >
                  Reset Filters
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                {filteredVehicles.map((veh) => {
                  const images = getVehicleImages(veh);
                  const { rawPrice, finalPrice, discountPct } = getVehicleDisplaySummary(veh);
                  const hasDiscount = discountPct > 0;

                  const dateQuery = new URLSearchParams();
                  if (startDate) dateQuery.set("start", startDate);
                  if (endDate) dateQuery.set("end", endDate);
                  const qs = dateQuery.toString();

                  const vehRanges = bookedRangesByVehicleId[veh.id] || [];
                  const totalUnits = Math.max(1, Number(veh.totalUnits || 1));
                  const remainingOnDates = startDate
                    ? getMinRemainingInRange(vehRanges, totalUnits, startDate, endDate)
                    : null;

                  return (
                    <Link
                      key={veh.id}
                      href={`/kendaraan/${encodeURIComponent(veh.id)}${qs ? `?${qs}` : ""}`}
                      className="group relative bg-white rounded-2xl shadow-sm hover:shadow-xl border border-[#E7E5E4]/80 flex flex-col hover:-translate-y-1 transition-all duration-200"
                    >
                      {hasDiscount && (
                        <span className="absolute -top-3.5 -right-3.5 z-20 w-14 h-14 rounded-full bg-[#EA580C] text-white border-2 border-white shadow-lg flex flex-col items-center justify-center leading-none">
                          <span className="text-[15px] font-extrabold">-{discountPct}%</span>
                          <span className="text-[9px] font-bold uppercase tracking-wider mt-0.5">OFF</span>
                        </span>
                      )}
                      <div className="relative aspect-[4/3] rounded-t-2xl overflow-hidden bg-white">
                        <img
                          src={images[0]}
                          alt={veh.name}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        />
                        <span className="absolute bottom-3 left-3 inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/95 text-[#1C1917] text-[11.5px] font-semibold shadow-sm">
                          <Car className="w-3.5 h-3.5 text-[#C2410C]" />
                          {normalizeVehicleType(veh.type)}
                        </span>
                        {remainingOnDates !== null && (
                          <span
                            className={`absolute top-3 left-3 inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-bold shadow-sm ${
                              remainingOnDates > 0
                                ? "bg-emerald-600 text-white"
                                : "bg-rose-600 text-white"
                            }`}
                          >
                            {remainingOnDates > 0
                              ? totalUnits > 1
                                ? `Tersedia (${remainingOnDates} unit)`
                                : "Tersedia"
                              : "Penuh di tanggal ini"}
                          </span>
                        )}
                      </div>

                      <div className="p-4 flex flex-col gap-3 flex-1 justify-between">
                        <div className="space-y-1.5">
                          <h2 className="font-[family-name:var(--font-plus-jakarta)] text-[16px] leading-[22px] font-bold text-[#1C1917] line-clamp-2 group-hover:text-[#C2410C] transition-colors">
                            {veh.name}
                          </h2>
                          <p className="text-[13px] leading-[19px] text-[#57534E] line-clamp-2">
                            {veh.description}
                          </p>
                        </div>

                        <div className="pt-3 border-t border-[#E7E5E4]/60 flex items-end justify-between gap-3">
                          <div className="flex flex-col gap-1 text-[12px] text-[#57534E]">
                            <span className="inline-flex items-center gap-1">
                              <Users className="w-3.5 h-3.5 text-[#B45309]" />
                              {veh.capacity} seats
                            </span>
                            <span className="inline-flex items-center gap-1">
                              <MapPin className="w-3.5 h-3.5 text-[#15803D]" />
                              {(veh.locations || []).join(", ") || "Bali"}
                            </span>
                          </div>

                          <div className="text-right">
                            {hasDiscount && (
                              <div className="text-[11px] text-[#A8A29E] line-through tabular-nums">
                                {formatRupiah(rawPrice)}
                              </div>
                            )}
                            <div className="font-[family-name:var(--font-plus-jakarta)] text-[15px] font-bold text-[#C2410C] tabular-nums whitespace-nowrap">
                              {formatRupiah(finalPrice)}
                              <span className="text-[11px] font-normal text-[#57534E]">
                                {veh.driverIncluded ? "/12 jam" : "/hari"}
                              </span>
                            </div>
                            {veh.driverIncluded && (
                              <div className="text-[10.5px] text-amber-700 font-medium">
                                Dengan Driver (12 jam/hari)
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    </Link>
                  );
                })}
              </div>
            )}
          </div>
        </section>
      </main>

      {/* Editorial Footer (Matched with Home) */}
      <footer className="bg-[#FAF1E4] text-[#1C1917] border-t border-[#E7E5E4]/60">
        <div className="max-w-[1480px] mx-auto px-4 sm:px-6 lg:px-8 pt-12 pb-8 flex flex-col gap-10">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-8">
            <div className="border-t border-[#1C1917] pt-3 flex flex-col gap-4">
              <div className="flex items-center gap-2 text-[11px] leading-[14px] font-semibold tracking-[0.08em] uppercase text-[#1C1917]">
                <span className="inline-block w-2 h-2 rounded-full bg-[#1C1917]" aria-hidden="true" />
                <span>SERVICES</span>
              </div>
              <ul className="flex flex-col gap-1.5 text-[14px] leading-[22px] text-[#1C1917]">
                <li>
                  <Link href="/destinasi" className="hover:text-[#C2410C] transition-colors">
                    Travel Packages
                  </Link>
                </li>
                <li>
                  <Link href="/kendaraan" className="hover:text-[#C2410C] transition-colors">
                    Car Rental
                  </Link>
                </li>
                <li>
                  <Link href="/#deals" className="hover:text-[#C2410C] transition-colors">
                    Exclusive Deals
                  </Link>
                </li>
              </ul>
            </div>

            <div className="border-t border-[#1C1917] pt-3 flex flex-col gap-4">
              <div className="flex items-center gap-2 text-[11px] leading-[14px] font-semibold tracking-[0.08em] uppercase text-[#1C1917]">
                <span
                  className="inline-block w-0 h-0 border-l-[4px] border-l-transparent border-r-[4px] border-r-transparent border-b-[7px] border-b-[#1C1917]"
                  aria-hidden="true"
                />
                <span>DESTINATIONS</span>
              </div>
              <ul className="flex flex-col gap-1.5 text-[14px] leading-[22px] text-[#1C1917]">
                <li>Bali, Indonesia</li>
                <li>Labuan Bajo</li>
                <li>Yogyakarta</li>
                <li>Jakarta</li>
              </ul>
            </div>

            <div className="border-t border-[#1C1917] pt-3 flex flex-col gap-4">
              <div className="flex items-center gap-2 text-[11px] leading-[14px] font-semibold tracking-[0.08em] uppercase text-[#1C1917]">
                <span className="inline-block w-2 h-2 rounded-full bg-[#1C1917]" aria-hidden="true" />
                <span>COMPANY</span>
              </div>
              <ul className="flex flex-col gap-1.5 text-[14px] leading-[22px] text-[#1C1917]">
                <li>
                  <Link href="/" className="hover:text-[#C2410C] transition-colors">
                    Home
                  </Link>
                </li>
                <li>
                  <Link href="/#how-to-book" className="hover:text-[#C2410C] transition-colors">
                    How to Book
                  </Link>
                </li>
                <li>
                  <Link href="/#reviews" className="hover:text-[#C2410C] transition-colors">
                    Reviews
                  </Link>
                </li>
                <li>
                  <Link href="/about" className="hover:text-[#C2410C] transition-colors">
                    Contact
                  </Link>
                </li>
              </ul>
            </div>

            <div className="border-t border-[#1C1917] pt-3 flex flex-col gap-4">
              <div className="flex items-center gap-2 text-[11px] leading-[14px] font-semibold tracking-[0.08em] uppercase text-[#1C1917]">
                <span
                  className="inline-block w-0 h-0 border-l-[4px] border-l-transparent border-r-[4px] border-r-transparent border-b-[7px] border-b-[#1C1917]"
                  aria-hidden="true"
                />
                <span>SOCIAL</span>
              </div>
              <ul className="flex flex-col gap-1.5 text-[14px] leading-[22px] text-[#1C1917]">
                <li>
                  <a href="https://instagram.com" target="_blank" rel="noreferrer" className="hover:text-[#C2410C] transition-colors">
                    Instagram
                  </a>
                </li>
                <li>
                  <a href="https://tiktok.com" target="_blank" rel="noreferrer" className="hover:text-[#C2410C] transition-colors">
                    TikTok
                  </a>
                </li>
                <li>
                  <a href="https://linkedin.com" target="_blank" rel="noreferrer" className="hover:text-[#C2410C] transition-colors">
                    LinkedIn
                  </a>
                </li>
              </ul>
            </div>
          </div>

          <div className="pt-4 w-full flex justify-center">
            <span className="w-full text-center font-[family-name:var(--font-plus-jakarta)] text-[16vw] sm:text-[14vw] lg:text-[175px] xl:text-[220px] leading-[0.9] tracking-[0.04em] sm:tracking-[0.06em] font-extrabold bg-gradient-to-b from-[#EE4B2B] via-[#F27A54] to-[#FAF1E4]/15 bg-clip-text text-transparent select-none">
              Desaka.
            </span>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 text-[12px] leading-[16px] text-[#57534E]">
            <Link href="/#privacy" className="hover:text-[#1C1917] transition-colors">
              Privacy Policy
            </Link>
            <span>© Desaka {new Date().getFullYear()}</span>
          </div>
        </div>
      </footer>

      {/* Vehicle Detail & Booking Modal */}
      {selectedVehicle && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setSelectedVehicle(null)}
        >
          <div
            className="bg-white rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto shadow-2xl border border-[#E7E5E4]"
            onClick={(e) => e.stopPropagation()}
          >
            {(() => {
              const images = getVehicleImages(selectedVehicle);
              const finalPrice = getDiscountedPrice(
                selectedVehicle.pricePerDay,
                selectedVehicle.discount
              );
              return (
                <>
                  <div className="relative h-64 bg-[#FEF9EC]">
                    <img
                      src={images[0]}
                      alt={selectedVehicle.name}
                      className="w-full h-full object-cover"
                    />
                    <button
                      type="button"
                      onClick={() => setSelectedVehicle(null)}
                      aria-label="Close modal"
                      className="absolute top-3 right-3 w-9 h-9 rounded-full bg-white/95 text-[#1C1917] flex items-center justify-center shadow hover:bg-white cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="p-6 space-y-5">
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div>
                        <div className="flex items-center gap-3 text-[12.5px] font-semibold text-[#B45309]">
                          <span>{selectedVehicle.brand}</span>
                          <span>•</span>
                          <span>{selectedVehicle.type}</span>
                          <span>•</span>
                          <span>{selectedVehicle.capacity} seats</span>
                        </div>
                        <h2 className="font-[family-name:var(--font-plus-jakarta)] text-[22px] font-bold text-[#1C1917] mt-1">
                          {selectedVehicle.name}
                        </h2>
                      </div>
                      <div className="text-right">
                        <span className="text-[11.5px] text-[#57534E]">Daily rate</span>
                        <div className="font-[family-name:var(--font-plus-jakarta)] text-[20px] font-extrabold text-[#C2410C] tabular-nums">
                          {formatRupiah(finalPrice)}
                          <span className="text-[12px] font-normal text-[#57534E]">/day</span>
                        </div>
                      </div>
                    </div>

                    <p className="text-[14px] leading-[22px] text-[#57534E]">
                      {selectedVehicle.description}
                    </p>

                    <div className="flex flex-wrap gap-2">
                      <span className="inline-flex items-center gap-1.5 text-[12.5px] font-medium bg-[#FAF9F6] px-3 py-1.5 rounded-lg border border-[#E7E5E4]">
                        <Check className="w-3.5 h-3.5 text-[#15803D]" />
                        {selectedVehicle.driverIncluded ? "Driver Included" : "Self Drive Available"}
                      </span>
                      {(selectedVehicle.locations || []).map((loc, idx) => (
                        <span
                          key={idx}
                          className="inline-flex items-center gap-1.5 text-[12.5px] font-medium bg-[#FAF9F6] px-3 py-1.5 rounded-lg border border-[#E7E5E4]"
                        >
                          <MapPin className="w-3.5 h-3.5 text-[#C2410C]" />
                          {loc}
                        </span>
                      ))}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-[#E7E5E4]">
                      <label className="flex flex-col gap-1">
                        <span className="text-[12px] font-semibold text-[#57534E]">
                          Pick-up Date
                        </span>
                        <input
                          type="date"
                          value={startDate}
                          onChange={(e) => setStartDate(e.target.value)}
                          className="rounded-lg border border-[#E7E5E4] px-3 py-2 text-[13.5px] focus:outline-none focus:border-[#C2410C]"
                        />
                      </label>
                      <label className="flex flex-col gap-1">
                        <span className="text-[12px] font-semibold text-[#57534E]">
                          Return Date
                        </span>
                        <input
                          type="date"
                          min={startDate || undefined}
                          value={endDate}
                          onChange={(e) => setEndDate(e.target.value)}
                          className="rounded-lg border border-[#E7E5E4] px-3 py-2 text-[13.5px] focus:outline-none focus:border-[#C2410C]"
                        />
                      </label>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleWhatsAppBooking(selectedVehicle)}
                      className="w-full inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-[#C2410C] text-white text-[14px] font-semibold hover:bg-[#9A3412] transition-colors cursor-pointer"
                    >
                      <MessageCircle className="w-4 h-4" />
                      <span>Book Vehicle via WhatsApp</span>
                    </button>
                  </div>
                </>
              );
            })()}
          </div>
        </div>
      )}
    </div>
  );
}
