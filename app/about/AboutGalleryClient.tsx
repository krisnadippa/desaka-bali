"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Expand, MapPin, X } from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";
import type { GalleryItem } from "@/lib/admin-data";

export default function AboutGalleryClient({
  items,
}: {
  items: GalleryItem[];
}) {
  const { lang } = useLanguage();
  const isId = lang === "id";
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const touchStartX = useRef<number | null>(null);

  const total = items.length;
  const activeItem = activeIndex !== null ? items[activeIndex] : null;

  const goPrev = useCallback(() => {
    setActiveIndex((prev) => {
      if (prev === null || total === 0) return prev;
      return (prev - 1 + total) % total;
    });
  }, [total]);

  const goNext = useCallback(() => {
    setActiveIndex((prev) => {
      if (prev === null || total === 0) return prev;
      return (prev + 1) % total;
    });
  }, [total]);

  useEffect(() => {
    if (activeIndex === null) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setActiveIndex(null);
      else if (e.key === "ArrowLeft") goPrev();
      else if (e.key === "ArrowRight") goNext();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [activeIndex, goPrev, goNext]);

  if (items.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-[#E7E5E4] bg-white p-12 text-center text-[14px] text-[#57534E]">
        {isId ? (
          <>Belum ada foto galeri aktif. Tambahkan foto dokumentasi melalui menu <strong>Galeri</strong> di panel Admin.</>
        ) : (
          <>No active gallery photos yet. Upload trip documentation from the <strong>Gallery</strong> menu in Admin.</>
        )}
      </div>
    );
  }

  return (
    <>
      {/* 3-Column Documentation Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {items.map((item, idx) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setActiveIndex(idx)}
            className="group relative h-72 rounded-2xl overflow-hidden bg-[#FAF1E4] border border-[#E7E5E4]/80 shadow-sm hover:shadow-xl transition-all duration-300 text-left cursor-pointer"
          >
            <img
              src={item.imageUrl || "/images/gambarsatu1.jpeg"}
              alt={item.title}
              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
            <span className="absolute top-3.5 right-3.5 inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-black/50 backdrop-blur-sm text-white text-[11px] font-medium opacity-0 group-hover:opacity-100 transition-opacity">
              <Expand className="w-3 h-3" />
              Preview
            </span>
            <div className="absolute bottom-0 left-0 right-0 p-5 text-white">
              <h3 className="font-[family-name:var(--font-plus-jakarta)] text-[16px] font-bold leading-snug line-clamp-1">
                {item.title}
              </h3>
              <p className="inline-flex items-center gap-1.5 text-[12.5px] text-white/85 mt-1">
                <MapPin className="w-3.5 h-3.5 text-orange-400 shrink-0" />
                <span>{item.location}</span>
              </p>
            </div>
          </button>
        ))}
      </div>

      {/* Lightbox Preview Modal */}
      {activeItem && activeIndex !== null && (
        <div
          className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6"
          onClick={() => setActiveIndex(null)}
          onTouchStart={(e) => {
            touchStartX.current = e.touches[0]?.clientX ?? null;
          }}
          onTouchEnd={(e) => {
            if (touchStartX.current === null) return;
            const endX = e.changedTouches[0]?.clientX ?? touchStartX.current;
            const delta = endX - touchStartX.current;
            touchStartX.current = null;
            if (delta > 50) goPrev();
            else if (delta < -50) goNext();
          }}
        >
          <div
            className="relative w-full max-w-4xl bg-white rounded-2xl overflow-hidden shadow-2xl flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Top Bar */}
            <div className="flex items-center justify-between px-4 sm:px-5 py-3 border-b border-[#E7E5E4]">
              <span className="text-[12px] font-semibold text-[#57534E] tabular-nums">
                {isId
                  ? `Dokumentasi ${activeIndex + 1} dari ${total}`
                  : `Photo ${activeIndex + 1} of ${total}`}
              </span>
              <button
                type="button"
                onClick={() => setActiveIndex(null)}
                className="p-1.5 rounded-lg text-[#57534E] hover:bg-slate-100 hover:text-[#1C1917] transition-colors cursor-pointer"
                aria-label="Tutup preview"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Image + Prev/Next */}
            <div className="relative bg-[#1C1917] flex items-center justify-center h-[52vh] sm:h-[60vh]">
              <img
                src={activeItem.imageUrl || "/images/gambarsatu1.jpeg"}
                alt={activeItem.title}
                className="max-h-full max-w-full object-contain select-none"
              />

              {total > 1 && (
                <>
                  <button
                    type="button"
                    onClick={goPrev}
                    className="absolute left-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-white/90 hover:bg-white text-[#1C1917] shadow-lg flex items-center justify-center transition-all cursor-pointer"
                    aria-label="Foto sebelumnya"
                  >
                    <ChevronLeft className="w-5 h-5" />
                  </button>
                  <button
                    type="button"
                    onClick={goNext}
                    className="absolute right-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-white/90 hover:bg-white text-[#1C1917] shadow-lg flex items-center justify-center transition-all cursor-pointer"
                    aria-label="Foto berikutnya"
                  >
                    <ChevronRight className="w-5 h-5" />
                  </button>
                </>
              )}
            </div>

            {/* Description & Thumbnails */}
            <div className="p-4 sm:p-5 bg-white space-y-3">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-[family-name:var(--font-plus-jakarta)] text-[18px] sm:text-[20px] font-bold text-[#1C1917]">
                    {activeItem.title}
                  </h3>
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-orange-50 border border-orange-200 text-[#C2410C] text-[12px] font-semibold">
                    <MapPin className="w-3.5 h-3.5" />
                    {activeItem.location}
                  </span>
                </div>
                <p className="text-[13.5px] leading-relaxed text-[#57534E]">
                  {isId ? (
                    <>
                      Dokumentasi resmi perjalanan &amp; layanan Desaka Bali di area{" "}
                      <strong className="text-[#1C1917]">{activeItem.location}</strong>. Geser foto atau gunakan tombol panah untuk melihat momen trip lainnya.
                    </>
                  ) : (
                    <>
                      Official travel &amp; service documentation by Desaka Bali in{" "}
                      <strong className="text-[#1C1917]">{activeItem.location}</strong>. Swipe or use the arrow buttons to browse more trip moments.
                    </>
                  )}
                </p>
              </div>

              {total > 1 && (
                <div className="flex items-center gap-2 overflow-x-auto pt-2 border-t border-[#E7E5E4]/60">
                  {items.map((thumb, idx) => (
                    <button
                      key={thumb.id}
                      type="button"
                      onClick={() => setActiveIndex(idx)}
                      className={`w-14 h-14 rounded-lg overflow-hidden shrink-0 border-2 transition-all cursor-pointer ${
                        idx === activeIndex
                          ? "border-[#EA580C] ring-2 ring-[#EA580C]/25"
                          : "border-transparent opacity-60 hover:opacity-100"
                      }`}
                    >
                      <img
                        src={thumb.imageUrl || "/images/gambarsatu1.jpeg"}
                        alt={thumb.title}
                        className="w-full h-full object-cover"
                      />
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
