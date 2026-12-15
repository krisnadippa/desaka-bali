"use client";

import { RotateCcw, Trash2 } from "lucide-react";
import { DamageMarker, DamageView } from "@/lib/rental-agreement";

interface VehicleConditionDiagramProps {
  markers: DamageMarker[];
  onChange?: (markers: DamageMarker[]) => void;
  readOnly?: boolean;
}

const VIEWS: { id: DamageView; label: string }[] = [
  { id: "front", label: "Tampak Depan" },
  { id: "back", label: "Tampak Belakang" },
  { id: "left", label: "Samping Kiri" },
  { id: "right", label: "Samping Kanan" },
];

function CarViewSvg({ view }: { view: DamageView }) {
  if (view === "front") {
    return (
      <svg viewBox="0 0 220 130" className="w-full h-28 select-none">
        <path
          d="M42 54 L58 26 C62 20 68 18 76 18 L144 18 C152 18 158 20 162 26 L178 54 L188 60 C193 63 195 68 195 74 L195 96 C195 101 191 105 186 105 L176 105 L176 113 C176 117 173 120 169 120 L155 120 C151 120 148 117 148 113 L148 105 L72 105 L72 113 C72 117 69 120 65 120 L51 120 C47 120 44 117 44 113 L44 105 L34 105 C29 105 25 101 25 96 L25 74 C25 68 27 63 32 60 Z"
          fill="#F8FAFC"
          stroke="#475569"
          strokeWidth="2.2"
        />
        <path d="M52 52 L64 28 L156 28 L168 52 Z" fill="#E2E8F0" stroke="#64748B" strokeWidth="1.5" />
        <rect x="34" y="68" width="24" height="12" rx="4" fill="#FEF3C7" stroke="#64748B" strokeWidth="1.5" />
        <rect x="162" y="68" width="24" height="12" rx="4" fill="#FEF3C7" stroke="#64748B" strokeWidth="1.5" />
        <rect x="74" y="70" width="72" height="16" rx="4" fill="#E2E8F0" stroke="#64748B" strokeWidth="1.5" />
        <rect x="88" y="92" width="44" height="8" rx="2" fill="#CBD5E1" />
      </svg>
    );
  }
  if (view === "back") {
    return (
      <svg viewBox="0 0 220 130" className="w-full h-28 select-none">
        <path
          d="M42 54 L58 26 C62 20 68 18 76 18 L144 18 C152 18 158 20 162 26 L178 54 L188 60 C193 63 195 68 195 74 L195 96 C195 101 191 105 186 105 L176 105 L176 113 C176 117 173 120 169 120 L155 120 C151 120 148 117 148 113 L148 105 L72 105 L72 113 C72 117 69 120 65 120 L51 120 C47 120 44 117 44 113 L44 105 L34 105 C29 105 25 101 25 96 L25 74 C25 68 27 63 32 60 Z"
          fill="#F8FAFC"
          stroke="#475569"
          strokeWidth="2.2"
        />
        <path d="M56 50 L66 28 L154 28 L164 50 Z" fill="#E2E8F0" stroke="#64748B" strokeWidth="1.5" />
        <rect x="34" y="64" width="28" height="14" rx="4" fill="#FECACA" stroke="#64748B" strokeWidth="1.5" />
        <rect x="158" y="64" width="28" height="14" rx="4" fill="#FECACA" stroke="#64748B" strokeWidth="1.5" />
        <rect x="86" y="70" width="48" height="14" rx="2" fill="#E2E8F0" stroke="#64748B" strokeWidth="1.5" />
      </svg>
    );
  }
  if (view === "left") {
    return (
      <svg viewBox="0 0 260 120" className="w-full h-28 select-none">
        <path
          d="M22 72 L30 52 L68 46 L96 24 L184 24 L216 48 L238 56 C244 58 246 64 246 70 L246 84 C246 88 242 92 236 92 L218 92 M176 92 L84 92 M44 92 L26 92 C20 92 18 86 22 72 Z"
          fill="#F8FAFC"
          stroke="#475569"
          strokeWidth="2.2"
        />
        <path d="M78 46 L100 29 L136 29 L136 46 Z" fill="#E2E8F0" stroke="#64748B" strokeWidth="1.5" />
        <path d="M142 29 L180 29 L204 46 L142 46 Z" fill="#E2E8F0" stroke="#64748B" strokeWidth="1.5" />
        <line x1="139" y1="26" x2="139" y2="88" stroke="#94A3B8" strokeWidth="1.2" />
        <circle cx="64" cy="92" r="18" fill="#334155" stroke="#1E293B" strokeWidth="2" />
        <circle cx="64" cy="92" r="8" fill="#CBD5E1" />
        <circle cx="196" cy="92" r="18" fill="#334155" stroke="#1E293B" strokeWidth="2" />
        <circle cx="196" cy="92" r="8" fill="#CBD5E1" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 260 120" className="w-full h-28 select-none">
      <path
        d="M238 72 L230 52 L192 46 L164 24 L76 24 L44 48 L22 56 C16 58 14 64 14 70 L14 84 C14 88 18 92 24 92 L42 92 M84 92 L176 92 M216 92 L234 92 C240 92 242 86 238 72 Z"
        fill="#F8FAFC"
        stroke="#475569"
        strokeWidth="2.2"
      />
      <path d="M182 46 L160 29 L124 29 L124 46 Z" fill="#E2E8F0" stroke="#64748B" strokeWidth="1.5" />
      <path d="M118 29 L80 29 L56 46 L118 46 Z" fill="#E2E8F0" stroke="#64748B" strokeWidth="1.5" />
      <line x1="121" y1="26" x2="121" y2="88" stroke="#94A3B8" strokeWidth="1.2" />
      <circle cx="64" cy="92" r="18" fill="#334155" stroke="#1E293B" strokeWidth="2" />
      <circle cx="64" cy="92" r="8" fill="#CBD5E1" />
      <circle cx="196" cy="92" r="18" fill="#334155" stroke="#1E293B" strokeWidth="2" />
      <circle cx="196" cy="92" r="8" fill="#CBD5E1" />
    </svg>
  );
}

export default function VehicleConditionDiagram({
  markers,
  onChange,
  readOnly = false,
}: VehicleConditionDiagramProps) {
  const handleAddMarker = (
    e: React.MouseEvent<HTMLDivElement>,
    view: DamageView
  ) => {
    if (readOnly || !onChange) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = Math.round(((e.clientX - rect.left) / rect.width) * 1000) / 10;
    const y = Math.round(((e.clientY - rect.top) / rect.height) * 1000) / 10;
    onChange([...markers, { x, y, view }]);
  };

  const handleRemoveMarker = (
    e: React.MouseEvent,
    targetIndex: number
  ) => {
    e.stopPropagation();
    if (readOnly || !onChange) return;
    onChange(markers.filter((_, idx) => idx !== targetIndex));
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-[12.5px] text-slate-500">
          {readOnly
            ? `Total ${markers.length} titik kerusakan/lecet ditandai.`
            : "Klik area bodi mobil untuk menandai titik lecet/kerusakan. Klik titik untuk menghapus."}
        </p>
        {!readOnly && onChange && markers.length > 0 && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onChange(markers.slice(0, -1))}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[12px] font-medium text-slate-600 bg-slate-100 hover:bg-slate-200 transition-colors cursor-pointer"
            >
              <RotateCcw size={13} />
              Undo
            </button>
            <button
              type="button"
              onClick={() => onChange([])}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[12px] font-medium text-rose-600 bg-rose-50 hover:bg-rose-100 transition-colors cursor-pointer"
            >
              <Trash2 size={13} />
              Reset ({markers.length})
            </button>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {VIEWS.map((view) => {
          const viewMarkers = markers
            .map((m, idx) => ({ ...m, globalIndex: idx }))
            .filter((m) => m.view === view.id);

          return (
            <div
              key={view.id}
              className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 flex flex-col gap-2"
            >
              <div className="flex items-center justify-between">
                <span className="text-[12px] font-semibold text-slate-700">
                  {view.label}
                </span>
                {viewMarkers.length > 0 && (
                  <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-orange-100 text-orange-700">
                    {viewMarkers.length} titik
                  </span>
                )}
              </div>

              <div
                onClick={(e) => handleAddMarker(e, view.id)}
                className={`relative rounded-lg bg-white border border-dashed border-slate-300 p-2 ${
                  readOnly ? "" : "cursor-crosshair hover:border-orange-400"
                }`}
              >
                <CarViewSvg view={view.id} />

                {viewMarkers.map((m) => (
                  <button
                    key={`${m.globalIndex}-${m.x}-${m.y}`}
                    type="button"
                    onClick={(e) => handleRemoveMarker(e, m.globalIndex)}
                    title={
                      readOnly
                        ? "Titik kerusakan"
                        : "Klik untuk hapus tanda ini"
                    }
                    style={{ left: `${m.x}%`, top: `${m.y}%` }}
                    className="absolute -translate-x-1/2 -translate-y-1/2 w-5 h-5 rounded-full bg-[#EA580C] text-white text-[10px] font-bold border-2 border-white shadow-md flex items-center justify-center hover:scale-110 transition-transform"
                  >
                    ✕
                  </button>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
