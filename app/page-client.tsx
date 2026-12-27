"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Fragment, useEffect, useRef, useState } from "react";
import DatePickerField from "@/components/DatePickerField";
import { LanguageSwitcher, useLanguage } from "@/components/LanguageProvider";
import {
  ArrowRight,
  Award,
  Car,
  Check,
  ChevronDown,
  Clock,
  Compass,
  Gift,
  Headphones,
  MailCheck,
  MapPin,
  Menu,
  Navigation,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Star,
  Ticket,
  X,
} from "lucide-react";
import type {
  Accommodation,
  Bundle,
  Mice,
  TourPackage,
  Vehicle,
  Wifi as WifiType,
} from "@/lib/admin-data";
import { getVehicleDisplaySummary } from "@/lib/vehicle-meta";

type SearchTabId = "car" | "packages";

interface PageClientProps {
  accommodations: Accommodation[];
  vehicles: Vehicle[];
  bundles: Bundle[];
  packages: TourPackage[];
  wifis: WifiType[];
  mice: Mice[];
  selectedCity?: string;
}

const SEARCH_TABS: {
  id: SearchTabId;
  label: string;
  cta: string;
  icon: typeof Car;
}[] = [
  { id: "car", label: "Car", cta: "Search Cars", icon: Car },
  { id: "packages", label: "Packages", cta: "Search Packages", icon: Gift },
];

interface DropdownOption {
  value: string;
  label: string;
  hint?: string;
}

const VEHICLE_TYPE_OPTIONS: DropdownOption[] = [
  { value: "All Vehicles", label: "All Vehicles", hint: "Show every available fleet" },
  { value: "Car (MPV / SUV)", label: "Car (MPV / SUV)", hint: "Up to 6 passengers" },
  { value: "Mini Bus (HiAce)", label: "Mini Bus (HiAce)", hint: "8–14 passengers" },
  { value: "Bus", label: "Bus", hint: "20–45 passengers" },
  { value: "Motorcycle", label: "Motorcycle", hint: "1–2 riders" },
];

const DURATION_OPTIONS: DropdownOption[] = [
  { value: "1 Day Tour", label: "1 Day Tour", hint: "Full-day private trip" },
  { value: "3 Days 2 Nights", label: "3 Days 2 Nights", hint: "Short getaway" },
  { value: "4 Days 3 Nights", label: "4 Days 3 Nights", hint: "Popular choice" },
  { value: "5 Days 4 Nights", label: "5 Days 4 Nights", hint: "Complete island tour" },
  { value: "7 Days 6 Nights", label: "7 Days 6 Nights", hint: "Extended holiday" },
];

const TRAVELER_OPTIONS: DropdownOption[] = [
  { value: "1 Adult", label: "1 Adult", hint: "Solo traveler" },
  { value: "2 Adults", label: "2 Adults", hint: "Couple / duo" },
  { value: "2 Adults, 1 Child", label: "2 Adults, 1 Child", hint: "Small family" },
  { value: "4 Adults (Group)", label: "4 Adults (Group)", hint: "Friends & family" },
  { value: "6+ Guests", label: "6+ Guests", hint: "Custom group rate" },
];

function SearchDropdown({
  label,
  value,
  options,
  onChange,
  className = "",
}: {
  label: string;
  value: string;
  options: DropdownOption[];
  onChange: (value: string) => void;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleEscape);
    };
  }, []);

  return (
    <div
      ref={containerRef}
      className={`relative flex flex-col gap-1 px-2 py-1 rounded hover:bg-[#FEF9EC]/50 transition-colors ${className}`}
    >
      <span className="text-[12px] leading-[16px] text-[#57534E]">{label}</span>
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
        className="w-full flex items-center justify-between gap-2 text-left text-[14px] leading-[20px] font-semibold text-[#1C1917] focus:outline-none cursor-pointer"
      >
        <span className="truncate">{value}</span>
        <ChevronDown
          className={`w-[18px] h-[18px] text-[#57534E] shrink-0 transition-transform duration-150 ${
            open ? "rotate-180 text-[#C2410C]" : ""
          }`}
          aria-hidden="true"
        />
      </button>

      {open && (
        <div
          role="listbox"
          className="absolute left-0 top-[calc(100%+10px)] z-40 w-full min-w-[230px] rounded-2xl bg-white border border-[#E7E5E4] shadow-xl p-1.5 flex flex-col gap-0.5"
        >
          {options.map((opt) => {
            const selected = opt.value === value;
            return (
              <button
                key={opt.value}
                type="button"
                role="option"
                aria-selected={selected}
                onClick={() => {
                  onChange(opt.value);
                  setOpen(false);
                }}
                className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-left transition-colors cursor-pointer ${
                  selected
                    ? "bg-[#FEF3C7]/70 text-[#C2410C]"
                    : "text-[#1C1917] hover:bg-[#FAF9F6]"
                }`}
              >
                <div className="flex flex-col">
                  <span className="text-[13px] leading-[18px] font-semibold">
                    {opt.label}
                  </span>
                  {opt.hint && (
                    <span className="text-[11px] leading-[14px] text-[#57534E]">
                      {opt.hint}
                    </span>
                  )}
                </div>
                {selected && <Check className="w-4 h-4 text-[#C2410C] shrink-0" aria-hidden="true" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

const POPULAR_DESTINATIONS = [
  {
    title: "Santorini, Greece",
    duration: "5 Days",
    rating: "4.8 (1200+)",
    price: "Rp 14.500.000",
    priceClass: "text-[#1C1917]",
    image:
      "https://lh3.googleusercontent.com/aida/ALJJyrDHF9QACqCz1Bwyvrbs8DHz1tvEKv-AALajpGe10aRIdze1aELg78Osv8rg0ndpbwISrTgeMXZw4oh-OwE3UbXpRGSeZD35m6l3-7CYh-9BQMhIFXf__mb2HNfTus7f62WM1BLzQCZSoSUxZQGL5gM3PO3RTREZYnyKXVfkSqG8fpW2LkLiK9lmFFNTl-pcgkuZ5F5JvPN7rKposmtKpJrP2WbpRp29jlyPL0ZJM-6Sqf0xcfmp8I8O",
    fallbackImage: "/images/destinasi.jpg",
    alt: "Whitewashed cliffside buildings with blue domes in Santorini, Greece",
  },
  {
    title: "Bali, Indonesia",
    duration: "7 Days",
    rating: "4.7 (950+)",
    price: "Rp 10.900.000",
    priceClass: "text-[#15803D]",
    image:
      "https://lh3.googleusercontent.com/aida/ALJJyrApO5ViavO7Fu4IG6Gs1F8sifuEWVe64eEJsg10Bgefa5XceJ-C7-YmNJYWisCcpFC7DZzH2b9T49TxEJiVOBZ2PIooMpfyYqrhuTgsetUk0VBSi0oWK4BTbWHZ5MZKquO93G5yeSJYFEK4-JXjM7w_5iKNqXR1q-NBJmFo2GA9wPsLa6obZ9kFEjxHQF-uojWcW_Bdq-SGJ5LHOOG5NZSfB9FdiNqlotYIuXm7xM5gt-ps",
    fallbackImage: "/images/bali.jpg",
    alt: "Ulun Danu Beratan Temple on calm lake water in Bali, Indonesia",
  },
  {
    title: "Maldives",
    duration: "6 Days",
    rating: "4.9 (1500+)",
    price: "Rp 20.500.000",
    priceClass: "text-[#C2410C]",
    image:
      "https://lh3.googleusercontent.com/aida/ALJJyrCol4-K9Dd9Alq63ms91_SIm2Gy8F3mnKL40nbdUpIZcDSZ3n0bupl5b8WICbs8TjaV8M7xwKp3mK9Y90Wpf7Zuol_WHuzK9QE_-082lDwfc_ZQHilKEa022BaidkOArWRledOb-ePzCe54pk3pUlbw4v6LSCJpbnGOxXdWQtSt55feHDa6ZJhMy1nAwr41c_U46HXS8rvRiJzQsuDgM1SZxvQxtC6UY_XKQb1pWDoQAxl9BeAKNrQ",
    fallbackImage: "/images/labuanbajo.jpg",
    alt: "Overwater villa and wooden pier over turquoise lagoon in the Maldives",
  },
  {
    title: "Paris, France",
    duration: "4 Days",
    rating: "4.6 (870+)",
    price: "Rp 7.900.000",
    priceClass: "text-[#B45309]",
    image:
      "https://lh3.googleusercontent.com/aida/ALJJyrBRqIuHwavvlUVFlBXDCpsaS0dG5ZRTHxfgHysMSmds65IKlbmtPSu7VFgQbYdzNp-Aj3gMtpBYJfvF5K9C9Knf5euVB8CkvQ0VZNCFIqAAPZ7JzliccbQBPmGw8IRFFMDaE9gXYTMGXzCDNbut9RDOu-bVrdb2VAqp8S5R-j57CWLZr_MjM9JgU55uUABqiKwCx1Cmi1r7jLcoU8GgLj5Ckr-fxmxCdefrcUlOTB3x10-fqCE",
    fallbackImage: "/images/destinasi1.jpg",
    alt: "Eiffel Tower viewed along the Seine river in Paris, France",
  },
];

const HERO_BG = "/images/herobaru1.jpeg";

const HOW_TO_BOOK_STEPS = [
  {
    number: "01",
    title: "Search Your Trip",
    titleId: "Pilih Paket / Armada",
    description: "Choose your destination, vehicle, dates, and number of travelers.",
    descriptionId: "Pilih destinasi, kendaraan, tanggal perjalanan, dan jumlah peserta.",
    icon: Compass,
  },
  {
    number: "02",
    title: "Compare & Customize",
    titleId: "Sesuaikan Kebutuhan",
    description: "Pick self-drive or with driver (12 hrs/day), itinerary, and add-ons.",
    descriptionId: "Pilih lepas kunci atau dengan driver (12 jam/hari), rute, dan fasilitas.",
    icon: SlidersHorizontal,
  },
  {
    number: "03",
    title: "Secure Checkout",
    titleId: "Pembayaran Aman",
    description: "Transparent pricing with zero hidden fees and clear schedule.",
    descriptionId: "Harga transparan tanpa biaya tersembunyi dengan jadwal yang jelas.",
    icon: ShieldCheck,
  },
  {
    number: "04",
    title: "Confirm to WhatsApp Admin",
    titleId: "Konfirmasi ke WhatsApp Admin",
    description: "Fast confirmation & schedule check directly via WhatsApp.",
    descriptionId: "Konfirmasi cepat dan pengecekan jadwal langsung melalui WhatsApp.",
    icon: Ticket,
  },
];

const TRAVELER_REVIEWS = [
  {
    name: "Maya Lin",
    initials: "ML",
    avatarClass: "bg-[#FEF3C7] text-[#B45309]",
    trip: "Bali, Indonesia",
    timeAgo: "2 weeks ago",
    quote:
      '"Booked our Bali honeymoon flights and villa through Wanderly. Everything matched the itinerary and support answered within minutes when we shifted our return date."',
  },
  {
    name: "Daniel Brooks",
    initials: "DB",
    avatarClass: "bg-[#FFEDD5] text-[#C2410C]",
    trip: "Santorini, Greece",
    timeAgo: "1 month ago",
    quote:
      '"Zero hidden fees at checkout. Comparing flight times and hotel bundles side-by-side saved us over Rp 5.000.000 on our Santorini trip."',
  },
  {
    name: "Siti Rahma",
    initials: "SR",
    avatarClass: "bg-[#DCFCE7] text-[#15803D]",
    trip: "Maldives",
    timeAgo: "3 weeks ago",
    quote:
      '"Super smooth mobile check-in and instant voucher delivery. Our family of four had a stress-free transfer in the Maldives."',
  },
  {
    name: "Andi Darmawan",
    initials: "AD",
    avatarClass: "bg-[#E0E7FF] text-[#3730A3]",
    trip: "Bali, Indonesia",
    timeAgo: "5 days ago",
    quote:
      '"The car rental with driver was punctual and super comfortable. Easy pickup straight from Ngurah Rai Airport to our resort in Uluwatu."',
  },
  {
    name: "Rachel Kim",
    initials: "RK",
    avatarClass: "bg-[#FCE7F3] text-[#9D174D]",
    trip: "Paris, France",
    timeAgo: "2 months ago",
    quote:
      '"Loved how clear the package breakdown was. Our museum passes, hotel, and airport transfer were all organized in one place."',
  },
  {
    name: "Erik Nugroho",
    initials: "EN",
    avatarClass: "bg-[#F5F5F4] text-[#1C1917]",
    trip: "Labuan Bajo, Indonesia",
    timeAgo: "3 weeks ago",
    quote:
      '"Great value for our group trip! Customer support helped us customize a 4-day private boat and island-hopping package without hassle."',
  },
];

export default function PageClient({
  accommodations,
  vehicles,
  bundles,
  packages,
  wifis,
  mice,
}: PageClientProps) {
  const router = useRouter();
  const { lang } = useLanguage();
  const isId = lang === "id";
  const [activeTab, setActiveTab] = useState<SearchTabId>("car");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [pickupLocation, setPickupLocation] = useState("Ngurah Rai Airport (DPS)");
  const [pickupDate, setPickupDate] = useState("2026-12-20");
  const [returnDate, setReturnDate] = useState("2026-12-23");
  const [vehicleType, setVehicleType] = useState("All Vehicles");

  const [packageDestination, setPackageDestination] = useState("Bali, Indonesia");
  const [checkinDate, setCheckinDate] = useState("2026-12-20");
  const [duration, setDuration] = useState("5 Days 4 Nights");
  const [travelers, setTravelers] = useState("2 Adults, 1 Child");

  const [newsletterEmail, setNewsletterEmail] = useState("");
  const [subscribed, setSubscribed] = useState(false);

  const activeTabConfig =
    SEARCH_TABS.find((tab) => tab.id === activeTab) ?? SEARCH_TABS[0];

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (activeTab === "car") {
      const params = new URLSearchParams({
        pickup: pickupLocation,
        start: pickupDate,
        end: returnDate,
        type: vehicleType,
      });
      router.push(`/kendaraan?${params.toString()}`);
      return;
    }

    const params = new URLSearchParams({
      destination: packageDestination,
      date: checkinDate,
      duration,
      travelers,
    });
    router.push(`/destinasi?${params.toString()}`);
  };

  const handleSubscribe = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newsletterEmail.trim()) return;
    setSubscribed(true);
    setNewsletterEmail("");
  };

  // Keep server props referenced cleanly for future DB integration
  void (
    accommodations.length +
    vehicles.length +
    bundles.length +
    packages.length +
    wifis.length +
    mice.length
  );

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF9F6] text-[#1C1917] font-[family-name:var(--font-be-vietnam)] antialiased">
      {/* Top Navigation Bar */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-[#E7E5E4]/40">
        <div className="max-w-[1480px] mx-auto px-4 sm:px-6 lg:px-8 h-[72px] flex items-center justify-between gap-6">
          {/* Brand Mark */}
          <Link href="#home" className="inline-flex items-center gap-3 shrink-0">
            <img
              src="/images/logodesaka.png"
              alt="Desaka"
              className="w-14 h-14 rounded-lg object-contain shrink-0 block"
            />
            <span className="font-[family-name:var(--font-plus-jakarta)] text-[24px] leading-none tracking-[-0.3px] font-bold text-[#EA580C] flex items-center">
              Desaka
            </span>
          </Link>

          {/* Primary Navigation Links */}
          <nav aria-label="Main navigation" className="hidden md:flex items-center gap-6">
            <Link
              href="#home"
              className="text-[14px] leading-[20px] font-semibold text-[#1C1917] hover:text-[#C2410C] transition-colors duration-150"
            >
              Home
            </Link>
            <Link
              href="/destinasi"
              className="text-[14px] leading-[20px] font-normal text-[#57534E] hover:text-[#C2410C] transition-colors duration-150"
            >
              {isId ? "Destinasi" : "Destinations"}
            </Link>
            <Link
              href="/kendaraan"
              className="text-[14px] leading-[20px] font-normal text-[#57534E] hover:text-[#C2410C] transition-colors duration-150"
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

          {/* Header Actions */}
          <div className="flex items-center gap-2 shrink-0">
            <LanguageSwitcher className="hidden sm:inline-flex" />
            <Link
              href="/about"
              className="hidden sm:inline-flex items-center justify-center gap-2 px-6 py-2 min-h-[40px] rounded bg-[#C2410C] text-white text-[14px] leading-[20px] font-semibold hover:opacity-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C2410C] transition-opacity duration-150"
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

        {/* Mobile Menu */}
        {mobileMenuOpen && (
          <div className="md:hidden border-t border-[#E7E5E4]/50 bg-white px-6 py-4 flex flex-col gap-2">
            <Link
              href="#home"
              onClick={() => setMobileMenuOpen(false)}
              className="py-1.5 text-[14px] font-semibold text-[#1C1917]"
            >
              Home
            </Link>
            <Link
              href="/destinasi"
              onClick={() => setMobileMenuOpen(false)}
              className="py-1.5 text-[14px] text-[#57534E]"
            >
              {isId ? "Destinasi" : "Destinations"}
            </Link>
            <Link
              href="/kendaraan"
              onClick={() => setMobileMenuOpen(false)}
              className="py-1.5 text-[14px] text-[#57534E]"
            >
              {isId ? "Sewa Kendaraan" : "Car Rental"}
            </Link>
            <Link
              href="/about"
              onClick={() => setMobileMenuOpen(false)}
              className="py-1.5 text-[14px] text-[#57534E]"
            >
              {isId ? "Tentang Kami" : "About Us"}
            </Link>
            <Link
              href="/about"
              onClick={() => setMobileMenuOpen(false)}
              className="mt-1 inline-flex items-center justify-center px-6 py-2 min-h-[40px] rounded bg-[#C2410C] text-white text-[14px] font-semibold"
            >
              {isId ? "Kontak" : "Contact"}
            </Link>
          </div>
        )}
      </header>

      <main className="flex-1">
        {/* Hero Section with Tropical Lagoon Backdrop & Floating Search */}
        <section id="home" className="relative bg-white pb-8">
          {/* Background Hero Photography */}
          <div className="absolute inset-0 pointer-events-none overflow-hidden">
            <img
              src={HERO_BG}
              onError={(e) => {
                e.currentTarget.src = "/images/hero10.jpg";
              }}
              alt="Desaka Bali vehicle fleet lineup at golden sunset"
              className="w-full h-full object-cover object-[center_72%] md:object-[right_72%]"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-white/95 from-20% via-white/70 via-45% to-transparent to-75%" />
            <div className="absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-white to-transparent" />
          </div>

          <div className="relative z-10 max-w-[1480px] mx-auto px-4 sm:px-6 lg:px-8 pt-12 pb-6">
            {/* Hero Copy */}
            <div className="max-w-xl flex flex-col gap-4 mb-8">
              <span className="text-[12px] leading-[16px] font-semibold uppercase tracking-widest text-[#B45309]">
                {isId ? "JELAJAHI BALI & NUSANTARA" : "EXPLORE THE WORLD"}
              </span>

              <h1 className="font-[family-name:var(--font-plus-jakarta)] text-[32px] leading-[38px] tracking-[-0.5px] md:text-[56px] md:leading-[62px] md:tracking-[-1px] font-extrabold text-[#1C1917] text-balance">
                {isId ? (
                  <>
                    Perjalanan Anda,
                    <br />
                    Komitmen <span className="text-[#EA580C]">Kami</span>
                  </>
                ) : (
                  <>
                    Your Trip,
                    <br />
                    Our <span className="text-[#EA580C]">Passion</span>
                  </>
                )}
              </h1>

              <p className="text-[16px] leading-[24px] text-[#57534E] text-pretty max-w-md">
                {isId
                  ? "Temukan destinasi menawan, sewa kendaraan terawat, dan pengalaman liburan tak terlupakan."
                  : "Discover breathtaking destinations, exclusive deals, and unforgettable experiences."}
              </p>
            </div>

            {/* Floating Trip Search Widget */}
            <div className="w-full">
              <div role="tablist" aria-label="Booking mode" className="inline-flex flex-wrap items-center gap-1">
                {SEARCH_TABS.map((tab) => {
                  const Icon = tab.icon;
                  const isSelected = activeTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      role="tab"
                      type="button"
                      aria-selected={isSelected}
                      onClick={() => setActiveTab(tab.id)}
                      className={`inline-flex items-center gap-2 px-6 py-2 min-h-[44px] rounded-t-xl text-[14px] leading-[20px] font-semibold transition-colors duration-150 cursor-pointer ${
                        isSelected
                          ? "bg-white text-[#C2410C] shadow-sm"
                          : "bg-white/85 text-[#1C1917] hover:bg-white"
                      }`}
                    >
                      <Icon
                        className={`w-[18px] h-[18px] ${
                          isSelected ? "text-[#C2410C]" : "text-[#57534E]"
                        }`}
                        aria-hidden="true"
                      />
                      <span>
                        {tab.id === "car"
                          ? isId
                            ? "Sewa Kendaraan"
                            : "Car Rental"
                          : isId
                            ? "Paket Tour"
                            : "Tour Packages"}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div
                role="tabpanel"
                className="bg-white p-4 rounded-b-2xl rounded-tr-2xl shadow-xl border border-[#E7E5E4]/50"
              >
                <form
                  onSubmit={handleSearchSubmit}
                  className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-2 items-end"
                >
                  {activeTab === "car" ? (
                    <>
                      {/* Pick-up Location */}
                      <label className="lg:col-span-3 flex flex-col gap-1 px-2 py-1 rounded hover:bg-[#FEF9EC]/50 transition-colors">
                        <span className="text-[12px] leading-[16px] text-[#57534E]">
                          {isId ? "Lokasi Pengantaran" : "Pick-up Location"}
                        </span>
                        <div className="flex items-center justify-between gap-1">
                          <input
                            type="text"
                            value={pickupLocation}
                            onChange={(e) => setPickupLocation(e.target.value)}
                            placeholder="City or Airport"
                            className="w-full bg-transparent border-0 p-0 text-[14px] leading-[20px] font-semibold text-[#1C1917] focus:outline-none focus:ring-0"
                          />
                          <MapPin className="w-[18px] h-[18px] text-[#57534E] shrink-0" aria-hidden="true" />
                        </div>
                      </label>

                      {/* Pick-up Date */}
                      <div className="lg:col-span-2 flex flex-col gap-1 px-2 py-1 rounded lg:border-l lg:border-[#E7E5E4]/60 hover:bg-[#FEF9EC]/50 transition-colors">
                        <span className="text-[12px] leading-[16px] text-[#57534E]">
                          Pick-up Date
                        </span>
                        <DatePickerField
                          value={pickupDate}
                          onChange={(val) => {
                            setPickupDate(val);
                            if (returnDate && val && returnDate < val) setReturnDate(val);
                          }}
                          variant="inline"
                        />
                      </div>

                      {/* Return Date */}
                      <div className="lg:col-span-2 flex flex-col gap-1 px-2 py-1 rounded lg:border-l lg:border-[#E7E5E4]/60 hover:bg-[#FEF9EC]/50 transition-colors">
                        <span className="text-[12px] leading-[16px] text-[#57534E]">
                          Return Date
                        </span>
                        <DatePickerField
                          value={returnDate}
                          min={pickupDate || undefined}
                          onChange={setReturnDate}
                          variant="inline"
                        />
                      </div>

                      {/* Vehicle Type */}
                      <SearchDropdown
                        label="Vehicle Type"
                        value={vehicleType}
                        options={VEHICLE_TYPE_OPTIONS}
                        onChange={setVehicleType}
                        className="lg:col-span-3 lg:border-l lg:border-[#E7E5E4]/60"
                      />
                    </>
                  ) : (
                    <>
                      {/* Destination */}
                      <label className="lg:col-span-3 flex flex-col gap-1 px-2 py-1 rounded hover:bg-[#FEF9EC]/50 transition-colors">
                        <span className="text-[12px] leading-[16px] text-[#57534E]">
                          Destination
                        </span>
                        <div className="flex items-center justify-between gap-1">
                          <input
                            type="text"
                            value={packageDestination}
                            onChange={(e) => setPackageDestination(e.target.value)}
                            placeholder="Where do you want to go?"
                            className="w-full bg-transparent border-0 p-0 text-[14px] leading-[20px] font-semibold text-[#1C1917] focus:outline-none focus:ring-0"
                          />
                          <MapPin className="w-[18px] h-[18px] text-[#57534E] shrink-0" aria-hidden="true" />
                        </div>
                      </label>

                      {/* Start Date */}
                      <div className="lg:col-span-2 flex flex-col gap-1 px-2 py-1 rounded lg:border-l lg:border-[#E7E5E4]/60 hover:bg-[#FEF9EC]/50 transition-colors">
                        <span className="text-[12px] leading-[16px] text-[#57534E]">
                          Start Date
                        </span>
                        <DatePickerField
                          value={checkinDate}
                          onChange={setCheckinDate}
                          variant="inline"
                        />
                      </div>

                      {/* Duration */}
                      <SearchDropdown
                        label="Duration"
                        value={duration}
                        options={DURATION_OPTIONS}
                        onChange={setDuration}
                        className="lg:col-span-2 lg:border-l lg:border-[#E7E5E4]/60"
                      />

                      {/* Travelers */}
                      <SearchDropdown
                        label="Travelers"
                        value={travelers}
                        options={TRAVELER_OPTIONS}
                        onChange={setTravelers}
                        className="lg:col-span-3 lg:border-l lg:border-[#E7E5E4]/60"
                      />
                    </>
                  )}

                  {/* Search CTA */}
                  <div className="lg:col-span-2 flex items-center">
                    <button
                      type="submit"
                      className="w-full inline-flex items-center justify-center px-4 py-2 min-h-[48px] rounded bg-[#C2410C] text-white text-[14px] leading-[20px] font-semibold hover:opacity-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C2410C] transition-opacity duration-150 cursor-pointer"
                    >
                      {activeTabConfig.cta}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          </div>
        </section>

        {/* Trust & Value Propositions Strip */}
        <section className="bg-white border-b border-[#E7E5E4]/40 py-6">
          <div className="max-w-[1480px] mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 md:grid-cols-3 gap-5 md:gap-6">
            <div className="flex items-center justify-start md:justify-center gap-4 w-full max-w-[300px] mx-auto md:max-w-none">
              <span className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-[#1C1917] text-white shrink-0">
                <ShieldCheck className="w-5 h-5" aria-hidden="true" />
              </span>
              <div className="flex flex-col">
                <h2 className="font-[family-name:var(--font-plus-jakarta)] text-[15px] leading-[22px] font-bold text-[#1C1917]">
                  Best Price Guarantee
                </h2>
                <p className="text-[12px] leading-[16px] text-[#57534E]">
                  We ensure you get the best deals
                </p>
              </div>
            </div>

            <div className="flex items-center justify-start md:justify-center gap-4 w-full max-w-[300px] mx-auto md:max-w-none">
              <span className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-[#EA580C] text-white shrink-0">
                <Headphones className="w-5 h-5" aria-hidden="true" />
              </span>
              <div className="flex flex-col">
                <h2 className="font-[family-name:var(--font-plus-jakarta)] text-[15px] leading-[22px] font-bold text-[#1C1917]">
                  24/7 Customer Support
                </h2>
                <p className="text-[12px] leading-[16px] text-[#57534E]">
                  We&apos;re here to help anytime
                </p>
              </div>
            </div>

            <div className="flex items-center justify-start md:justify-center gap-4 w-full max-w-[300px] mx-auto md:max-w-none">
              <span className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-[#F59E0B] text-[#1C1917] shrink-0">
                <Award className="w-5 h-5" aria-hidden="true" />
              </span>
              <div className="flex flex-col">
                <h2 className="font-[family-name:var(--font-plus-jakarta)] text-[15px] leading-[22px] font-bold text-[#1C1917]">
                  Easy &amp; Secure Booking
                </h2>
                <p className="text-[12px] leading-[16px] text-[#57534E]">
                  Book with confidence
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Popular Destinations Section */}
        <section id="destinations" className="py-12">
          <div className="max-w-[1480px] mx-auto px-4 sm:px-6 lg:px-8 flex flex-col gap-6">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div className="flex flex-col gap-1">
                <span className="text-[12px] leading-[16px] font-semibold uppercase tracking-wider text-[#B45309]">
                  {isId ? "JELAJAHI DESTINASI POPULER" : "EXPLORE TOP DESTINATIONS"}
                </span>
                <h2 className="font-[family-name:var(--font-plus-jakarta)] text-[28px] leading-[34px] tracking-[-0.3px] font-bold text-[#1C1917]">
                  {isId ? "Destinasi Populer" : "Popular Destinations"}
                </h2>
              </div>

              <Link
                href="/destinasi"
                className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded bg-white text-[#C2410C] text-[14px] leading-[20px] font-semibold hover:bg-[#FEF3C7] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C2410C] transition-colors duration-150"
              >
                <span>{isId ? "Lihat Semua Destinasi" : "View All Destinations"}</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Link>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 items-stretch">
              {(packages.filter((p) => p.status !== "Inactive").slice(0, 4).length > 0
                ? packages
                    .filter((p) => p.status !== "Inactive")
                    .slice(0, 4)
                    .map((pkg) => {
                      const firstImg =
                        pkg.imageUrl
                          ?.split(",")
                          .map((u) => u.trim())
                          .filter(Boolean)[0] || "/images/destinasi.jpg";
                      const discountPct = Number(pkg.discount || 0);
                      const finalPrice =
                        discountPct > 0
                          ? Math.round(pkg.price * (1 - discountPct / 100))
                          : pkg.price;
                      return {
                        id: pkg.id,
                        title: pkg.name,
                        location: pkg.location,
                        duration: pkg.duration,
                        discount: discountPct,
                        price: `Rp ${finalPrice.toLocaleString("id-ID")}`,
                        image: firstImg,
                        fallbackImage: "/images/destinasi.jpg",
                        alt: pkg.name,
                        href: `/destinasi/${encodeURIComponent(pkg.id)}`,
                      };
                    })
                : POPULAR_DESTINATIONS.map((d, idx) => ({
                    id: `fallback-${idx}`,
                    title: d.title,
                    location: d.title,
                    duration: d.duration,
                    discount: 0,
                    price: d.price,
                    image: d.image,
                    fallbackImage: d.fallbackImage,
                    alt: d.alt,
                    href: `/destinasi?destination=${encodeURIComponent(d.title)}`,
                  }))
              ).map((dest) => (
                <Link key={dest.id} href={dest.href} className="block h-full">
                  <article className="relative h-full bg-white rounded-2xl shadow-md border border-[#E7E5E4]/60 flex flex-col hover:-translate-y-1 transition-transform duration-150">
                    {dest.discount > 0 && (
                      <span className="absolute -top-3.5 -right-3.5 z-20 w-14 h-14 rounded-full bg-[#EA580C] text-white border-2 border-white shadow-lg flex flex-col items-center justify-center leading-none">
                        <span className="text-[15px] font-extrabold">-{dest.discount}%</span>
                        <span className="text-[9px] font-bold uppercase tracking-wider mt-0.5">OFF</span>
                      </span>
                    )}
                    <div className="relative aspect-[4/3] rounded-t-2xl overflow-hidden bg-white">
                      <img
                        src={dest.image}
                        onError={(e) => {
                          e.currentTarget.src = dest.fallbackImage;
                        }}
                        alt={dest.alt}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="p-4 flex flex-col gap-2 flex-1 justify-between">
                      <header>
                        <h3 className="font-[family-name:var(--font-plus-jakarta)] text-[15px] leading-[22px] font-bold text-[#1C1917] line-clamp-1">
                          {dest.title}
                        </h3>
                      </header>
                      <div className="flex items-end justify-between gap-2">
                        <div className="flex flex-col gap-1">
                          <span className="inline-flex items-center gap-1 text-[12px] leading-[16px] text-[#57534E]">
                            <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>{dest.duration}</span>
                          </span>
                          <span className="inline-flex items-center gap-1 text-[12px] leading-[16px] text-[#57534E] line-clamp-1">
                            <MapPin className="w-3.5 h-3.5 text-[#C2410C]" aria-hidden="true" />
                            <span>{dest.location}</span>
                          </span>
                        </div>
                        <div className="flex flex-col items-end">
                          <span className="text-[12px] leading-[16px] text-[#57534E]">
                            from
                          </span>
                          <span
                            className="font-[family-name:var(--font-plus-jakarta)] text-[15px] leading-[22px] font-bold tabular-nums whitespace-nowrap text-[#C2410C]"
                          >
                            {dest.price}
                          </span>
                        </div>
                      </div>
                    </div>
                  </article>
                </Link>
              ))}
            </div>
          </div>
        </section>

        {/* Explore Our Car Rental Section */}
        <section id="car-rental" className="pb-12">
          <div className="max-w-[1480px] mx-auto px-4 sm:px-6 lg:px-8 flex flex-col gap-6">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div className="flex flex-col gap-1">
                <span className="text-[12px] leading-[16px] font-semibold uppercase tracking-wider text-[#B45309]">
                  {isId ? "JELAJAHI SEWA KENDARAAN" : "EXPLORE OUR CAR RENTAL"}
                </span>
                <h2 className="font-[family-name:var(--font-plus-jakarta)] text-[28px] leading-[34px] tracking-[-0.3px] font-bold text-[#1C1917]">
                  {isId ? "Armada & Sewa Kendaraan Populer" : "Popular Vehicles & Rentals"}
                </h2>
              </div>

              <Link
                href="/kendaraan"
                className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded bg-white text-[#C2410C] text-[14px] leading-[20px] font-semibold hover:bg-[#FEF3C7] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C2410C] transition-colors duration-150"
              >
                <span>{isId ? "Lihat Semua Kendaraan" : "View All Vehicles"}</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Link>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 items-stretch">
              {vehicles
                .filter((v) => v.status !== "Inactive")
                .slice()
                .sort((a, b) => {
                  const rank = (t?: string) => {
                    const l = String(t || "").toLowerCase();
                    if (l.includes("mini bus")) return 1;
                    if (l.includes("bus")) return 2;
                    if (l.includes("motor") || l.includes("bike") || l.includes("scooter")) return 3;
                    return 0;
                  };
                  return rank(a.type) - rank(b.type);
                })
                .slice(0, 4)
                .map((veh) => {
                  const firstImg =
                    veh.imageUrl
                      ?.split(",")
                      .map((u) => u.trim())
                      .filter(Boolean)[0] || "/images/gambarsatu1.jpeg";
                  const { finalPrice, discountPct } = getVehicleDisplaySummary(veh);
                  return (
                    <Link
                      key={veh.id}
                      href={`/kendaraan/${encodeURIComponent(veh.id)}`}
                      className="block h-full"
                    >
                      <article className="relative h-full bg-white rounded-2xl shadow-md border border-[#E7E5E4]/60 flex flex-col hover:-translate-y-1 transition-transform duration-150">
                        {discountPct > 0 && (
                          <span className="absolute -top-3.5 -right-3.5 z-20 w-14 h-14 rounded-full bg-[#EA580C] text-white border-2 border-white shadow-lg flex flex-col items-center justify-center leading-none">
                            <span className="text-[15px] font-extrabold">-{discountPct}%</span>
                            <span className="text-[9px] font-bold uppercase tracking-wider mt-0.5">OFF</span>
                          </span>
                        )}
                        <div className="relative aspect-[4/3] rounded-t-2xl overflow-hidden bg-white">
                          <img
                            src={firstImg}
                            alt={veh.name}
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <div className="p-4 flex flex-col gap-2 flex-1 justify-between">
                          <header>
                            <h3 className="font-[family-name:var(--font-plus-jakarta)] text-[15px] leading-[22px] font-bold text-[#1C1917] line-clamp-1">
                              {veh.name}
                            </h3>
                          </header>
                          <div className="flex items-end justify-between gap-2">
                            <div className="flex flex-col gap-1">
                              <span className="inline-flex items-center gap-1 text-[12px] leading-[16px] text-[#57534E]">
                                <Car className="w-3.5 h-3.5 text-[#B45309]" aria-hidden="true" />
                                <span>
                                  {veh.capacity} {isId ? "kursi" : "seats"} •{" "}
                                  {veh.driverIncluded
                                    ? isId
                                      ? "12 jam/hari"
                                      : "12 hrs/day"
                                    : isId
                                      ? "24 jam/hari"
                                      : "24 hrs/day"}
                                </span>
                              </span>
                              <span className="inline-flex items-center gap-1 text-[12px] leading-[16px] text-[#57534E] line-clamp-1">
                                <MapPin className="w-3.5 h-3.5 text-[#C2410C]" aria-hidden="true" />
                                <span>{(veh.locations || []).join(", ") || "Bali"}</span>
                              </span>
                            </div>
                            <div className="flex flex-col items-end">
                              <span className="text-[12px] leading-[16px] text-[#57534E]">
                                from
                              </span>
                              <span
                                className="font-[family-name:var(--font-plus-jakarta)] text-[15px] leading-[22px] font-bold tabular-nums whitespace-nowrap text-[#C2410C]"
                              >
                                Rp {finalPrice.toLocaleString("id-ID")}
                              </span>
                            </div>
                          </div>
                        </div>
                      </article>
                    </Link>
                  );
                })}
            </div>
          </div>
        </section>

        {/* How to Book Section */}
        <section id="how-to-book" className="py-14 bg-[#FAF9F6] border-t border-[#E7E5E4]/40">
          <div className="max-w-[1480px] mx-auto px-4 sm:px-6 lg:px-8 flex flex-col gap-6">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div className="flex flex-col gap-1">
                <span className="text-[12px] leading-[16px] font-semibold uppercase tracking-wider text-[#B45309]">
                  {isId ? "PROSES PEMESANAN MUDAH" : "SIMPLE BOOKING PROCESS"}
                </span>
                <h2 className="font-[family-name:var(--font-plus-jakarta)] text-[28px] leading-[34px] tracking-[-0.3px] font-bold text-[#1C1917]">
                  {isId ? "Cara Booking" : "How to Book"}
                </h2>
              </div>
              <Link
                href="#home"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#C2410C] text-white text-[13.5px] font-semibold hover:bg-[#9A3412] transition-colors shadow-xs"
              >
                <span>{isId ? "Mulai Booking" : "Start Booking"}</span>
                <Navigation className="w-3.5 h-3.5" aria-hidden="true" />
              </Link>
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 rounded-[20px] overflow-hidden border border-[#E7E5E4] shadow-sm bg-white">
              {HOW_TO_BOOK_STEPS.map((step, idx) => {
                const Icon = step.icon;
                const isSecondRow = idx >= 2;
                const textOrderClass =
                  idx === 0
                    ? "order-1"
                    : idx === 1
                      ? "order-3"
                      : idx === 2
                        ? "order-5 lg:order-6"
                        : "order-7 lg:order-8";
                const iconOrderClass =
                  idx === 0
                    ? "order-2"
                    : idx === 1
                      ? "order-4"
                      : idx === 2
                        ? "order-6 lg:order-5"
                        : "order-8 lg:order-7";

                return (
                  <Fragment key={step.number}>
                    <div
                      className={`${textOrderClass} bg-white p-6 sm:p-8 min-h-[210px] sm:min-h-[245px] flex flex-col justify-between gap-6 border-b border-r border-[#E7E5E4]/70 ${
                        isSecondRow ? "lg:border-b-0" : ""
                      }`}
                    >
                      <div className="space-y-1.5">
                        <span className="text-[12.5px] font-semibold text-[#78716C] tabular-nums block">
                          {step.number}
                        </span>
                        <h3 className="font-[family-name:var(--font-plus-jakarta)] text-[17px] sm:text-[20px] leading-[24px] font-bold text-[#1C1917]">
                          {isId ? step.titleId : step.title}
                        </h3>
                      </div>
                      <p className="text-[13px] sm:text-[13.5px] leading-[20px] text-[#57534E]">
                        {isId ? step.descriptionId : step.description}
                      </p>
                    </div>

                    <div
                      className={`${iconOrderClass} bg-[#EA580C] p-6 sm:p-8 min-h-[210px] sm:min-h-[245px] flex items-center justify-center border-b border-[#C2410C]/30 ${
                        isSecondRow ? "lg:border-b-0" : ""
                      }`}
                    >
                      <Icon
                        className="w-10 h-10 sm:w-11 sm:h-11 text-white stroke-[1.5]"
                        aria-hidden="true"
                      />
                    </div>
                  </Fragment>
                );
              })}
            </div>
          </div>
        </section>

        {/* Google Maps Reviews Section */}
        <section id="reviews" className="py-12">
          <div className="max-w-[1480px] mx-auto px-4 sm:px-6 lg:px-8 flex flex-col gap-6">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div className="flex flex-col gap-1">
                <span className="text-[12px] leading-[16px] font-semibold uppercase tracking-wider text-[#B45309]">
                  TRAVELER REVIEWS
                </span>
                <h2 className="font-[family-name:var(--font-plus-jakarta)] text-[28px] leading-[34px] tracking-[-0.3px] font-bold text-[#1C1917]">
                  Rated 4.9 on Google Maps
                </h2>
              </div>

              {/* Google Maps Summary Badge */}
              <div className="inline-flex items-center gap-4 px-4 py-2 rounded-2xl bg-white border border-[#E7E5E4]/60 shadow-sm">
                <svg viewBox="0 0 24 24" className="w-6 h-6 shrink-0" aria-hidden="true">
                  <path
                    fill="#4285F4"
                    d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                  />
                </svg>
                <div className="flex flex-col">
                  <div className="flex items-center gap-1">
                    <span className="font-[family-name:var(--font-plus-jakarta)] text-[15px] leading-[22px] font-bold text-[#1C1917] tabular-nums">
                      4.9
                    </span>
                    <div className="flex items-center text-[#F59E0B]" aria-label="4.9 out of 5 stars">
                      {Array.from({ length: 5 }).map((_, i) => (
                        <Star key={i} className="w-3.5 h-3.5 fill-[#F59E0B]" aria-hidden="true" />
                      ))}
                    </div>
                  </div>
                  <span className="text-[12px] leading-[16px] text-[#57534E]">
                    Based on 2,480+ Google Maps reviews
                  </span>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-stretch">
              {TRAVELER_REVIEWS.map((review) => (
                <article
                  key={review.name}
                  className="h-full bg-white rounded-2xl p-6 border border-[#E7E5E4]/60 shadow-sm flex flex-col justify-between gap-4"
                >
                  <div className="flex flex-col gap-2">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center text-[#F59E0B]" aria-label="5 out of 5 stars">
                        {Array.from({ length: 5 }).map((_, i) => (
                          <Star key={i} className="w-3.5 h-3.5 fill-[#F59E0B]" aria-hidden="true" />
                        ))}
                      </div>
                      <span className="text-[12px] leading-[16px] text-[#57534E]">
                        {review.timeAgo}
                      </span>
                    </div>
                    <p className="text-[14px] leading-[20px] text-[#1C1917] text-pretty">
                      {review.quote}
                    </p>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#E7E5E4]/40">
                    <div className="flex items-center gap-3">
                      <span
                        aria-hidden="true"
                        className={`inline-flex items-center justify-center w-10 h-10 rounded-full font-[family-name:var(--font-plus-jakarta)] text-[13px] font-bold tracking-wide shrink-0 ${review.avatarClass}`}
                      >
                        {review.initials}
                      </span>
                      <div className="flex flex-col">
                        <span className="font-[family-name:var(--font-plus-jakarta)] text-[15px] leading-[22px] font-bold text-[#1C1917]">
                          {review.name}
                        </span>
                        <span className="text-[12px] leading-[16px] text-[#57534E]">
                          {review.trip}
                        </span>
                      </div>
                    </div>
                    <MapPin className="w-[18px] h-[18px] text-[#B45309]" aria-hidden="true" />
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* Exclusive Deals Newsletter Banner */}
        <section id="deals" className="py-12">
          <div className="max-w-[1480px] mx-auto px-4 sm:px-6 lg:px-8">
            <div className="relative rounded-[20px] overflow-hidden bg-[#1C1917] text-white shadow-lg grid grid-cols-1 lg:grid-cols-12 items-stretch">
              {/* Left Content & Form */}
              <div className="lg:col-span-7 p-8 flex flex-col gap-6 relative z-10">
                <div className="flex items-start gap-4">
                  <span className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-white text-[#1C1917] shrink-0 shadow-sm">
                    <MailCheck className="w-6 h-6" aria-hidden="true" />
                  </span>
                  <div className="flex flex-col gap-1">
                    <h2 className="font-[family-name:var(--font-plus-jakarta)] text-[22px] leading-[28px] tracking-[-0.2px] font-bold text-white">
                      {isId ? "Dapatkan Promo Eksklusif" : "Unlock Exclusive Deals"}
                    </h2>
                    <p className="text-[14px] leading-[20px] text-white/90">
                      {isId
                        ? "Daftar sekarang dan dapatkan diskon hingga 20% untuk pemesanan pertama!"
                        : "Sign up now and get up to 20% off on your first booking!"}
                    </p>
                  </div>
                </div>

                <form
                  onSubmit={handleSubscribe}
                  className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 max-w-xl"
                >
                  <input
                    type="email"
                    required
                    value={newsletterEmail}
                    onChange={(e) => {
                      setNewsletterEmail(e.target.value);
                      if (subscribed) setSubscribed(false);
                    }}
                    placeholder={isId ? "Masukkan email Anda" : "Enter your email"}
                    aria-label={isId ? "Masukkan email Anda" : "Enter your email"}
                    className="flex-1 px-4 py-2 min-h-[44px] rounded bg-white/15 border border-white/35 text-white text-[14px] leading-[20px] placeholder:text-white/75 focus:outline-none focus:border-white focus:ring-1 focus:ring-white"
                  />
                  <button
                    type="submit"
                    className="inline-flex items-center justify-center px-6 py-2 min-h-[44px] rounded bg-[#F59E0B] text-[#1C1917] text-[14px] leading-[20px] font-semibold hover:bg-[#FBBF24] transition-colors duration-150 cursor-pointer shrink-0 shadow-sm"
                  >
                    {isId ? "Berlangganan" : "Subscribe"}
                  </button>
                </form>

                {subscribed && (
                  <p className="text-[13px] font-medium text-[#F59E0B]">
                    Thank you for subscribing! Check your inbox for your exclusive welcome offer.
                  </p>
                )}

                <div className="flex flex-col gap-2 pt-2 border-t border-white/10 max-w-xl">
                  <p className="text-[13px] leading-[18px] text-white/75">
                    Join 25,000+ travelers receiving handpicked flight drops, seasonal resort offers, and member-only promo codes straight to your inbox.
                  </p>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[12px] leading-[16px] text-white/60">
                    <span>✓ Weekly curated deals</span>
                    <span>✓ Instant 20% welcome voucher</span>
                    <span>✓ No spam, unsubscribe anytime</span>
                  </div>
                </div>
              </div>

              {/* Right Luggage Visual */}
              <div className="lg:col-span-5 relative h-56 lg:h-auto flex items-end justify-end overflow-hidden">
                <img
                  src="/images/deals-luggage.png"
                  alt="Travel luggage and vacation gear"
                  className="w-full h-full object-cover object-center"
                />
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer id="about" className="bg-[#FAF1E4] text-[#1C1917] pt-14 pb-8 border-t border-[#E7E5E4]/60 overflow-hidden">
        <div className="max-w-[1480px] mx-auto px-4 sm:px-6 lg:px-8 flex flex-col gap-12">
          {/* 4-Column Top Directory */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-8 lg:gap-12">
            {/* SERVICES */}
            <div className="border-t border-[#1C1917] pt-3 flex flex-col gap-4">
              <div className="flex items-center gap-2 text-[11px] leading-[14px] font-semibold tracking-[0.08em] uppercase text-[#1C1917]">
                <span className="inline-block w-2 h-2 rounded-full bg-[#1C1917]" aria-hidden="true" />
                <span>SERVICES</span>
              </div>
              <ul className="flex flex-col gap-1.5 text-[14px] leading-[22px] text-[#1C1917]">
                <li>
                  <Link href="/destinasi#kendaraan" className="hover:text-[#C2410C] transition-colors">
                    Car Rental
                  </Link>
                </li>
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
                  <Link href="#how-to-book" className="hover:text-[#C2410C] transition-colors">
                    How to Book
                  </Link>
                </li>
              </ul>
            </div>

            {/* DESTINATIONS */}
            <div className="border-t border-[#1C1917] pt-3 flex flex-col gap-4">
              <div className="flex items-center gap-2 text-[11px] leading-[14px] font-semibold tracking-[0.08em] uppercase text-[#1C1917]">
                <span
                  className="inline-block w-0 h-0 border-l-[4px] border-l-transparent border-r-[4px] border-r-transparent border-b-[7px] border-b-[#1C1917]"
                  aria-hidden="true"
                />
                <span>DESTINATIONS</span>
              </div>
              <ul className="flex flex-col gap-1.5 text-[14px] leading-[22px] text-[#1C1917]">
                <li>
                  <Link href="/destinasi" className="hover:text-[#C2410C] transition-colors">
                    Bali, Indonesia
                  </Link>
                </li>
                <li>
                  <Link href="#destinations" className="hover:text-[#C2410C] transition-colors">
                    Santorini, Greece
                  </Link>
                </li>
                <li>
                  <Link href="#destinations" className="hover:text-[#C2410C] transition-colors">
                    Maldives
                  </Link>
                </li>
                <li>
                  <Link href="#destinations" className="hover:text-[#C2410C] transition-colors">
                    Paris, France
                  </Link>
                </li>
              </ul>
            </div>

            {/* COMPANY */}
            <div className="border-t border-[#1C1917] pt-3 flex flex-col gap-4">
              <div className="flex items-center gap-2 text-[11px] leading-[14px] font-semibold tracking-[0.08em] uppercase text-[#1C1917]">
                <span className="inline-block w-2 h-2 rounded-full bg-[#1C1917]" aria-hidden="true" />
                <span>COMPANY</span>
              </div>
              <ul className="flex flex-col gap-1.5 text-[14px] leading-[22px] text-[#1C1917]">
                <li>
                  <Link href="#home" className="hover:text-[#C2410C] transition-colors">
                    Home
                  </Link>
                </li>
                <li>
                  <Link href="#how-to-book" className="hover:text-[#C2410C] transition-colors">
                    How to Book
                  </Link>
                </li>
                <li>
                  <Link href="#reviews" className="hover:text-[#C2410C] transition-colors">
                    Reviews
                  </Link>
                </li>
                <li>
                  <Link href="#deals" className="hover:text-[#C2410C] transition-colors">
                    Deals
                  </Link>
                </li>
              </ul>
            </div>

            {/* SOCIAL */}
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
                  <a
                    href="https://instagram.com"
                    target="_blank"
                    rel="noreferrer"
                    className="hover:text-[#C2410C] transition-colors"
                  >
                    Instagram
                  </a>
                </li>
                <li>
                  <a
                    href="https://tiktok.com"
                    target="_blank"
                    rel="noreferrer"
                    className="hover:text-[#C2410C] transition-colors"
                  >
                    TikTok
                  </a>
                </li>
                <li>
                  <a
                    href="https://linkedin.com"
                    target="_blank"
                    rel="noreferrer"
                    className="hover:text-[#C2410C] transition-colors"
                  >
                    LinkedIn
                  </a>
                </li>
                <li>
                  <Link href="#deals" className="hover:text-[#C2410C] transition-colors">
                    Exclusive Deals
                  </Link>
                </li>
              </ul>
            </div>
          </div>

          {/* Giant Editorial Wordmark */}
          <div className="pt-4 w-full flex justify-center">
            <span className="w-full text-center font-[family-name:var(--font-plus-jakarta)] text-[16vw] sm:text-[14vw] lg:text-[175px] xl:text-[220px] leading-[0.9] tracking-[0.04em] sm:tracking-[0.06em] font-extrabold bg-gradient-to-b from-[#EE4B2B] via-[#F27A54] to-[#FAF1E4]/15 bg-clip-text text-transparent select-none">
              Desaka.
            </span>
          </div>

          {/* Bottom Legal Row */}
          <div className="flex flex-wrap items-center justify-between gap-4 text-[12px] leading-[16px] text-[#57534E]">
            <Link href="#privacy" className="hover:text-[#1C1917] transition-colors">
              Privacy Policy
            </Link>
            <span>© Desaka {new Date().getFullYear()}</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
