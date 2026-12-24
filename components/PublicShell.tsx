"use client";

import Link from "next/link";
import { useState } from "react";
import { Menu, X } from "lucide-react";
import { LanguageSwitcher, useLanguage } from "@/components/LanguageProvider";

export function PublicNavbar({
  active = "home",
}: {
  active?: "home" | "destinasi" | "kendaraan" | "about";
}) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const { lang } = useLanguage();
  const isId = lang === "id";

  return (
    <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-[#E7E5E4]/40">
      <div className="max-w-[1480px] mx-auto px-4 sm:px-6 lg:px-8 h-[72px] flex items-center justify-between gap-6">
        <Link href="/" className="inline-flex items-center gap-2.5 shrink-0">
          <img
            src="/images/logodesaka.png"
            alt="Desaka"
            className="w-12 h-12 rounded-lg object-contain shrink-0"
          />
          <span className="font-[family-name:var(--font-plus-jakarta)] text-[22px] leading-[28px] tracking-[-0.2px] font-bold text-[#1C1917]">
            Desaka
          </span>
        </Link>

        <nav aria-label="Main navigation" className="hidden md:flex items-center gap-6">
          <Link
            href="/"
            className={`text-[14px] leading-[20px] transition-colors duration-150 ${
              active === "home"
                ? "font-semibold text-[#C2410C]"
                : "font-normal text-[#57534E] hover:text-[#C2410C]"
            }`}
          >
            Home
          </Link>
          <Link
            href="/destinasi"
            className={`text-[14px] leading-[20px] transition-colors duration-150 ${
              active === "destinasi"
                ? "font-semibold text-[#C2410C]"
                : "font-normal text-[#57534E] hover:text-[#C2410C]"
            }`}
          >
            {isId ? "Destinasi" : "Destinations"}
          </Link>
          <Link
            href="/kendaraan"
            className={`text-[14px] leading-[20px] transition-colors duration-150 ${
              active === "kendaraan"
                ? "font-semibold text-[#C2410C]"
                : "font-normal text-[#57534E] hover:text-[#C2410C]"
            }`}
          >
            {isId ? "Sewa Kendaraan" : "Car Rental"}
          </Link>
          <Link
            href="/#deals"
            className="text-[14px] leading-[20px] font-normal text-[#57534E] hover:text-[#C2410C] transition-colors duration-150"
          >
            {isId ? "Promo" : "Deals"}
          </Link>
          <Link
            href="/about"
            className={`text-[14px] leading-[20px] transition-colors duration-150 ${
              active === "about"
                ? "font-semibold text-[#C2410C]"
                : "font-normal text-[#57534E] hover:text-[#C2410C]"
            }`}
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
            {isId ? "Destinasi" : "Destinations"}
          </Link>
          <Link href="/kendaraan" onClick={() => setMobileMenuOpen(false)} className="py-1.5 text-[14px] text-[#57534E]">
            {isId ? "Sewa Kendaraan" : "Car Rental"}
          </Link>
          <Link href="/#deals" onClick={() => setMobileMenuOpen(false)} className="py-1.5 text-[14px] text-[#57534E]">
            {isId ? "Promo" : "Deals"}
          </Link>
          <Link href="/about" onClick={() => setMobileMenuOpen(false)} className="py-1.5 text-[14px] text-[#57534E]">
            {isId ? "Tentang Kami" : "About Us"}
          </Link>
          <div className="pt-1 flex items-center justify-between gap-2">
            <LanguageSwitcher />
            <Link
              href="/about"
              onClick={() => setMobileMenuOpen(false)}
              className="flex-1 inline-flex items-center justify-center px-6 py-2 min-h-[40px] rounded bg-[#C2410C] text-white text-[14px] font-semibold"
            >
              {isId ? "Kontak" : "Contact"}
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}

export function PublicFooter() {
  const { lang } = useLanguage();
  const isId = lang === "id";
  return (
    <footer className="bg-[#FAF1E4] text-[#1C1917] border-t border-[#E7E5E4]/60">
      <div className="max-w-[1480px] mx-auto px-4 sm:px-6 lg:px-8 pt-12 pb-8 flex flex-col gap-10">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-8">
          <div className="border-t border-[#1C1917] pt-3 flex flex-col gap-4">
            <div className="flex items-center gap-2 text-[11px] leading-[14px] font-semibold tracking-[0.08em] uppercase text-[#1C1917]">
              <span className="inline-block w-2 h-2 rounded-full bg-[#1C1917]" aria-hidden="true" />
              <span>{isId ? "LAYANAN" : "SERVICES"}</span>
            </div>
            <ul className="flex flex-col gap-1.5 text-[14px] leading-[22px] text-[#1C1917]">
              <li>
                <Link href="/destinasi" className="hover:text-[#C2410C] transition-colors">
                  {isId ? "Paket Wisata" : "Travel Packages"}
                </Link>
              </li>
              <li>
                <Link href="/kendaraan" className="hover:text-[#C2410C] transition-colors">
                  {isId ? "Sewa Kendaraan" : "Car Rental"}
                </Link>
              </li>
              <li>
                <Link href="/#how-to-book" className="hover:text-[#C2410C] transition-colors">
                  {isId ? "Cara Booking" : "How to Book"}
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
                <Link href="/#reviews" className="hover:text-[#C2410C] transition-colors">
                  Reviews
                </Link>
              </li>
              <li>
                <Link href="/#deals" className="hover:text-[#C2410C] transition-colors">
                  Deals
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
  );
}
