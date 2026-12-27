"use client";

import React, { useEffect, useRef, useState } from "react";
import { Check, Maximize2, Move, RotateCcw, X, ZoomIn, ZoomOut } from "lucide-react";

export interface CropQueueItem {
  name: string;
  dataUrl: string;
}

interface ImageCropModalProps {
  queue: CropQueueItem[];
  onConfirm: (croppedDataUrls: string[]) => void;
  onCancel: () => void;
}

const TARGET_WIDTH = 1200;
const TARGET_HEIGHT = 900; // 4:3 standard card ratio

export default function ImageCropModal({
  queue,
  onConfirm,
  onCancel,
}: ImageCropModalProps) {
  const [currentIdx, setCurrentIdx] = useState(0);
  const [results, setResults] = useState<string[]>([]);
  const [fitMode, setFitMode] = useState<"contain" | "cover">("contain");
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [naturalSize, setNaturalSize] = useState({ w: 0, h: 0 });
  const [boxSize, setBoxSize] = useState({ w: 480, h: 360 });
  const [processing, setProcessing] = useState(false);

  const containerRef = useRef<HTMLDivElement>(null);
  const imgRef = useRef<HTMLImageElement>(null);
  const dragRef = useRef<{
    dragging: boolean;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  }>({ dragging: false, startX: 0, startY: 0, origX: 0, origY: 0 });

  const currentItem = queue[currentIdx];

  useEffect(() => {
    setCurrentIdx(0);
    setResults([]);
  }, [queue]);

  useEffect(() => {
    setZoom(1);
    setOffset({ x: 0, y: 0 });
    setFitMode("contain");
    const imgEl = imgRef.current;
    if (imgEl && imgEl.complete && imgEl.naturalWidth > 0) {
      setNaturalSize({ w: imgEl.naturalWidth, h: imgEl.naturalHeight });
    } else {
      setNaturalSize({ w: 0, h: 0 });
    }
  }, [currentIdx, currentItem?.dataUrl]);

  useEffect(() => {
    const updateSize = () => {
      if (!containerRef.current) return;
      const rect = containerRef.current.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setBoxSize({ w: rect.width, h: rect.height });
      }
    };
    updateSize();
    window.addEventListener("resize", updateSize);
    return () => window.removeEventListener("resize", updateSize);
  }, [queue.length]);

  if (!currentItem) return null;

  const getDrawMetrics = (
    w: number,
    h: number,
    natW = naturalSize.w,
    natH = naturalSize.h
  ) => {
    if (!natW || !natH) {
      return { drawW: w, drawH: h, maxOffX: 0, maxOffY: 0 };
    }
    const baseScale =
      fitMode === "cover"
        ? Math.max(w / natW, h / natH)
        : Math.min(w / natW, h / natH) * 0.94;
    const scale = baseScale * zoom;
    const drawW = natW * scale;
    const drawH = natH * scale;
    const maxOffX = fitMode === "cover" ? Math.max(0, (drawW - w) / 2) : w * 0.4;
    const maxOffY = fitMode === "cover" ? Math.max(0, (drawH - h) / 2) : h * 0.4;
    return { drawW, drawH, maxOffX, maxOffY };
  };

  const clampOffset = (x: number, y: number, nextZoom = zoom, nextMode = fitMode) => {
    if (!naturalSize.w || !naturalSize.h) return { x: 0, y: 0 };
    const baseScale =
      nextMode === "cover"
        ? Math.max(boxSize.w / naturalSize.w, boxSize.h / naturalSize.h)
        : Math.min(boxSize.w / naturalSize.w, boxSize.h / naturalSize.h) * 0.94;
    const scale = baseScale * nextZoom;
    const drawW = naturalSize.w * scale;
    const drawH = naturalSize.h * scale;
    const maxOffX =
      nextMode === "cover" ? Math.max(0, (drawW - boxSize.w) / 2) : boxSize.w * 0.4;
    const maxOffY =
      nextMode === "cover" ? Math.max(0, (drawH - boxSize.h) / 2) : boxSize.h * 0.4;
    return {
      x: Math.max(-maxOffX, Math.min(maxOffX, x)),
      y: Math.max(-maxOffY, Math.min(maxOffY, y)),
    };
  };

  const metrics = getDrawMetrics(boxSize.w, boxSize.h);
  const clamped = clampOffset(offset.x, offset.y);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      dragging: true,
      startX: e.clientX,
      startY: e.clientY,
      origX: clamped.x,
      origY: clamped.y,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current.dragging) return;
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;
    setOffset(clampOffset(dragRef.current.origX + dx, dragRef.current.origY + dy));
  };

  const handlePointerUp = () => {
    dragRef.current.dragging = false;
  };

  const handleApply = async () => {
    setProcessing(true);
    try {
      const img = new Image();
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = reject;
        img.src = currentItem.dataUrl;
      });

      const canvas = document.createElement("canvas");
      canvas.width = TARGET_WIDTH;
      canvas.height = TARGET_HEIGHT;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Canvas unavailable");

      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      ctx.fillStyle = "#FFFFFF";
      ctx.fillRect(0, 0, TARGET_WIDTH, TARGET_HEIGHT);

      const boxMetrics = getDrawMetrics(boxSize.w, boxSize.h, img.naturalWidth, img.naturalHeight);
      const scaleFactor = TARGET_WIDTH / boxSize.w;
      const drawW = boxMetrics.drawW * scaleFactor;
      const drawH = boxMetrics.drawH * scaleFactor;
      const drawX = (TARGET_WIDTH - drawW) / 2 + clamped.x * scaleFactor;
      const drawY = (TARGET_HEIGHT - drawH) / 2 + clamped.y * scaleFactor;

      ctx.drawImage(img, drawX, drawY, drawW, drawH);
      const outputDataUrl = canvas.toDataURL("image/jpeg", 0.92);

      const nextResults = [...results, outputDataUrl];
      if (currentIdx + 1 < queue.length) {
        setResults(nextResults);
        setCurrentIdx(currentIdx + 1);
      } else {
        onConfirm(nextResults);
      }
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/70 backdrop-blur-xs p-4">
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200">
          <div>
            <h3 className="text-[15px] font-bold text-slate-800">
              Sesuaikan Gambar (4:3)
            </h3>
            <p className="text-[11.5px] text-slate-500">
              {queue.length > 1
                ? `Gambar ${currentIdx + 1} dari ${queue.length}: ${currentItem.name}`
                : currentItem.name}
            </p>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-4">
          {/* Mode Switch */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex rounded-xl bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => {
                  setFitMode("contain");
                  setZoom(1);
                  setOffset({ x: 0, y: 0 });
                }}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[12px] font-semibold transition-colors cursor-pointer ${
                  fitMode === "contain"
                    ? "bg-white text-orange-700 shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <Maximize2 size={13} />
                Fit Utuh (Tanpa Terpotong)
              </button>
              <button
                type="button"
                onClick={() => {
                  setFitMode("cover");
                  setZoom(1);
                  setOffset({ x: 0, y: 0 });
                }}
                className={`px-3 py-1.5 rounded-lg text-[12px] font-semibold transition-colors cursor-pointer ${
                  fitMode === "cover"
                    ? "bg-white text-slate-900 shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Crop Penuh (4:3)
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                setZoom(1);
                setOffset({ x: 0, y: 0 });
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[12px] font-medium text-slate-600 hover:bg-slate-100 cursor-pointer"
            >
              <RotateCcw size={13} />
              Reset
            </button>
          </div>

          {/* Interactive 4:3 Frame */}
          <div
            ref={containerRef}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            className="relative w-full aspect-[4/3] rounded-xl overflow-hidden border-2 border-slate-200 bg-white select-none touch-none cursor-grab active:cursor-grabbing"
          >
            <img
              ref={imgRef}
              src={currentItem.dataUrl}
              alt="Crop preview"
              draggable={false}
              onLoad={(e) => {
                const img = e.currentTarget;
                if (img.naturalWidth > 0 && img.naturalHeight > 0) {
                  setNaturalSize({ w: img.naturalWidth, h: img.naturalHeight });
                }
              }}
              style={{
                position: "absolute",
                width: `${metrics.drawW}px`,
                height: `${metrics.drawH}px`,
                maxWidth: "none",
                maxHeight: "none",
                left: `${(boxSize.w - metrics.drawW) / 2 + clamped.x}px`,
                top: `${(boxSize.h - metrics.drawH) / 2 + clamped.y}px`,
              }}
            />

            {fitMode === "cover" && (
              <div className="pointer-events-none absolute inset-0 grid grid-cols-3 grid-rows-3">
                {Array.from({ length: 9 }).map((_, i) => (
                  <div key={i} className="border border-white/25" />
                ))}
              </div>
            )}

            <div className="pointer-events-none absolute bottom-2.5 left-1/2 -translate-x-1/2 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-900/60 text-white text-[11px] font-medium backdrop-blur-xs">
              <Move size={12} />
              <span>Geser posisi gambar</span>
            </div>
          </div>

          {/* Zoom slider */}
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => {
                const minZoom = fitMode === "contain" ? 0.6 : 1;
                const next = Math.max(minZoom, Number((zoom - 0.1).toFixed(2)));
                setZoom(next);
                setOffset(clampOffset(offset.x, offset.y, next));
              }}
              className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 cursor-pointer"
            >
              <ZoomOut size={15} />
            </button>
            <input
              type="range"
              min={fitMode === "contain" ? 0.6 : 1}
              max={3}
              step={0.05}
              value={zoom}
              onChange={(e) => {
                const next = Number(e.target.value);
                setZoom(next);
                setOffset(clampOffset(offset.x, offset.y, next));
              }}
              className="flex-1 accent-orange-600 cursor-pointer"
            />
            <button
              type="button"
              onClick={() => {
                const next = Math.min(3, Number((zoom + 0.1).toFixed(2)));
                setZoom(next);
                setOffset(clampOffset(offset.x, offset.y, next));
              }}
              className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 cursor-pointer"
            >
              <ZoomIn size={15} />
            </button>
            <span className="text-[12px] font-semibold text-slate-600 w-12 text-right tabular-nums">
              {Math.round(zoom * 100)}%
            </span>
          </div>

          <p className="text-[11.5px] text-slate-500">
            Hasil upload otomatis diseragamkan ke ukuran <strong>1200 × 900 px (4:3)</strong> dengan kualitas tinggi.
          </p>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2.5 px-5 py-3.5 bg-slate-50 border-t border-slate-200">
          <button
            type="button"
            onClick={onCancel}
            disabled={processing}
            className="px-4 py-2 rounded-xl border border-slate-300 bg-white text-[13px] font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer disabled:opacity-50"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={handleApply}
            disabled={processing}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-orange-600 text-white text-[13px] font-semibold hover:bg-orange-700 cursor-pointer disabled:opacity-50"
          >
            <Check size={15} />
            <span>
              {processing
                ? "Memproses..."
                : currentIdx + 1 < queue.length
                  ? "Lanjut Gambar Berikutnya"
                  : "Gunakan & Upload"}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
