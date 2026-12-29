"use client";

import { useEffect, useRef, useState } from "react";
import { Crosshair, ExternalLink, MapPin, Search, X } from "lucide-react";
import "leaflet/dist/leaflet.css";

interface MapPinPickerProps {
  mapsUrl: string;
  onChangeMapsUrl: (url: string) => void;
  onSuggestAddress?: (address: string) => void;
}

interface SearchResult {
  place_id: number;
  display_name: string;
  lat: string;
  lon: string;
}

function parseCoordsFromUrl(url: string): { lat: number; lng: number } | null {
  if (!url) return null;
  const match = url.match(/(-?\d+\.\d+),\s*(-?\d+\.\d+)/);
  if (!match) return null;
  const lat = parseFloat(match[1]);
  const lng = parseFloat(match[2]);
  if (Number.isNaN(lat) || Number.isNaN(lng)) return null;
  return { lat, lng };
}

export default function MapPinPicker({
  mapsUrl,
  onChangeMapsUrl,
  onSuggestAddress,
}: MapPinPickerProps) {
  const [mapOpen, setMapOpen] = useState(false);
  const [searchText, setSearchText] = useState("");
  const [searching, setSearching] = useState(false);
  const [results, setResults] = useState<SearchResult[]>([]);
  const [locating, setLocating] = useState(false);
  const [geoError, setGeoError] = useState("");

  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<any>(null);
  const markerRef = useRef<any>(null);
  const leafletRef = useRef<any>(null);

  const parsedCoords = parseCoordsFromUrl(mapsUrl);

  const buildGoogleMapsLink = (lat: number, lng: number) =>
    `https://www.google.com/maps?q=${lat.toFixed(6)},${lng.toFixed(6)}`;

  const reverseGeocode = async (lat: number, lng: number) => {
    if (!onSuggestAddress) return;
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&zoom=17&addressdetails=1`
      );
      if (!res.ok) return;
      const data = await res.json();
      if (data?.display_name) {
        onSuggestAddress(data.display_name);
      }
    } catch {
      // Ignore reverse-geocode errors silently
    }
  };

  const placeMarkerAt = (lat: number, lng: number, pan = true) => {
    const L = leafletRef.current;
    const map = mapInstanceRef.current;
    if (!L || !map) return;

    const pinIcon = L.divIcon({
      className: "desaka-map-pin",
      html: `<div style="width:32px;height:32px;display:flex;align-items:center;justify-content:center;filter:drop-shadow(0 3px 6px rgba(0,0,0,0.35));">
        <svg viewBox="0 0 24 24" width="32" height="32" fill="#EA580C" stroke="#FFFFFF" stroke-width="2">
          <path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7z"/>
          <circle cx="12" cy="9" r="2.6" fill="#FFFFFF" stroke="none"/>
        </svg>
      </div>`,
      iconSize: [32, 32],
      iconAnchor: [16, 32],
    });

    if (markerRef.current) {
      markerRef.current.setLatLng([lat, lng]);
    } else {
      const marker = L.marker([lat, lng], { icon: pinIcon, draggable: true }).addTo(map);
      marker.on("dragend", () => {
        const pos = marker.getLatLng();
        onChangeMapsUrl(buildGoogleMapsLink(pos.lat, pos.lng));
        reverseGeocode(pos.lat, pos.lng);
      });
      markerRef.current = marker;
    }

    if (pan) {
      map.setView([lat, lng], Math.max(map.getZoom(), 15), { animate: true });
    }
  };

  useEffect(() => {
    if (!mapOpen || !mapContainerRef.current) return;
    let cancelled = false;

    (async () => {
      const L = (await import("leaflet")).default;
      if (cancelled || !mapContainerRef.current) return;
      leafletRef.current = L;

      if (!mapInstanceRef.current) {
        const initial = parsedCoords || { lat: -8.670458, lng: 115.212629 }; // Bali center
        const initialZoom = parsedCoords ? 15 : 11;

        const map = L.map(mapContainerRef.current, {
          center: [initial.lat, initial.lng],
          zoom: initialZoom,
          zoomControl: true,
        });

        L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
          attribution: "&copy; OpenStreetMap",
          maxZoom: 19,
        }).addTo(map);

        map.on("click", (e: any) => {
          const { lat, lng } = e.latlng;
          placeMarkerAt(lat, lng, false);
          onChangeMapsUrl(buildGoogleMapsLink(lat, lng));
          reverseGeocode(lat, lng);
        });

        mapInstanceRef.current = map;

        if (parsedCoords) {
          placeMarkerAt(parsedCoords.lat, parsedCoords.lng, false);
        }

        setTimeout(() => {
          map.invalidateSize();
        }, 120);
      } else {
        setTimeout(() => {
          mapInstanceRef.current?.invalidateSize();
        }, 80);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [mapOpen]);

  useEffect(() => {
    return () => {
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
        markerRef.current = null;
      }
    };
  }, []);

  const handleUseMyLocation = () => {
    setGeoError("");
    if (!navigator.geolocation) {
      setGeoError("Browser tidak mendukung GPS lokasi.");
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { latitude, longitude } = pos.coords;
        onChangeMapsUrl(buildGoogleMapsLink(latitude, longitude));
        reverseGeocode(latitude, longitude);
        setMapOpen(true);
        setTimeout(() => {
          placeMarkerAt(latitude, longitude, true);
        }, 200);
        setLocating(false);
      },
      () => {
        setGeoError("Izin lokasi ditolak. Silakan pilih titik langsung di peta.");
        setMapOpen(true);
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const handleSearch = async () => {
    const q = searchText.trim();
    if (!q) return;
    setSearching(true);
    setGeoError("");
    try {
      const query = /bali/i.test(q) ? q : `${q}, Bali`;
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&countrycodes=id&limit=5&q=${encodeURIComponent(
          query
        )}`
      );
      if (!res.ok) throw new Error("Search failed");
      const data: SearchResult[] = await res.json();
      setResults(data);
      if (data.length === 0) {
        setGeoError("Lokasi tidak ditemukan, coba nama hotel/area lain atau tap di peta.");
      }
    } catch {
      setGeoError("Gagal mencari lokasi. Silakan tap titik langsung di peta.");
    } finally {
      setSearching(false);
    }
  };

  const handleSelectResult = (item: SearchResult) => {
    const lat = parseFloat(item.lat);
    const lng = parseFloat(item.lon);
    if (Number.isNaN(lat) || Number.isNaN(lng)) return;
    onChangeMapsUrl(buildGoogleMapsLink(lat, lng));
    if (onSuggestAddress) onSuggestAddress(item.display_name);
    setResults([]);
    setSearchText(item.display_name.split(",")[0] || item.display_name);
    setMapOpen(true);
    setTimeout(() => {
      placeMarkerAt(lat, lng, true);
    }, 150);
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[12px] font-semibold text-[#1C1917]">
          Titik Google Maps Pengiriman (Opsional)
        </span>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleUseMyLocation}
            disabled={locating}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-orange-50 text-[#C2410C] border border-orange-200 text-[11px] font-semibold hover:bg-orange-100 transition-colors cursor-pointer disabled:opacity-60"
          >
            <Crosshair className="w-3 h-3" />
            <span>{locating ? "Mencari..." : "Lokasi Saya"}</span>
          </button>
          <button
            type="button"
            onClick={() => setMapOpen((v) => !v)}
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-[11px] font-semibold transition-colors cursor-pointer ${
              mapOpen
                ? "bg-[#1C1917] text-white border-[#1C1917]"
                : "bg-white text-[#1C1917] border-[#E7E5E4] hover:border-[#C2410C] hover:text-[#C2410C]"
            }`}
          >
            {mapOpen ? <X className="w-3 h-3" /> : <MapPin className="w-3 h-3 text-[#C2410C]" />}
            <span>{mapOpen ? "Tutup Peta" : "Pilih di Peta"}</span>
          </button>
        </div>
      </div>

      {mapOpen && (
        <div className="rounded-xl border border-[#E7E5E4] bg-[#FAF9F6] p-2.5 space-y-2">
          <div className="flex gap-1.5">
            <div className="relative flex-1">
              <Search className="w-3.5 h-3.5 text-[#A8A29E] absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    handleSearch();
                  }
                }}
                placeholder="Cari hotel, villa, atau area di Bali..."
                className="w-full pl-8 pr-2.5 py-1.5 rounded-lg border border-[#E7E5E4] bg-white text-[12px] focus:outline-none focus:border-[#C2410C]"
              />
            </div>
            <button
              type="button"
              onClick={handleSearch}
              disabled={searching}
              className="px-3 py-1.5 rounded-lg bg-[#C2410C] text-white text-[11.5px] font-semibold hover:bg-[#9A3412] cursor-pointer disabled:opacity-60"
            >
              {searching ? "..." : "Cari"}
            </button>
          </div>

          {results.length > 0 && (
            <div className="rounded-lg border border-[#E7E5E4] bg-white divide-y divide-[#F5F5F4] max-h-36 overflow-y-auto shadow-xs">
              {results.map((r) => (
                <button
                  key={r.place_id}
                  type="button"
                  onClick={() => handleSelectResult(r)}
                  className="w-full text-left px-2.5 py-2 text-[11.5px] text-[#1C1917] hover:bg-orange-50 transition-colors cursor-pointer flex items-start gap-1.5"
                >
                  <MapPin className="w-3.5 h-3.5 text-[#C2410C] shrink-0 mt-0.5" />
                  <span className="line-clamp-2">{r.display_name}</span>
                </button>
              ))}
            </div>
          )}

          <div
            ref={mapContainerRef}
            className="w-full h-[240px] rounded-lg overflow-hidden border border-[#E7E5E4] bg-white z-0"
          />
          <p className="text-[11px] text-[#57534E]">
            Klik atau geser pin merah di peta untuk menentukan titik pengantaran. Link Google Maps akan terisi otomatis.
          </p>
        </div>
      )}

      {geoError && <p className="text-[11px] text-rose-600">{geoError}</p>}

      <div className="flex items-center gap-1.5">
        <input
          type="url"
          value={mapsUrl}
          onChange={(e) => onChangeMapsUrl(e.target.value)}
          placeholder="Link Google Maps otomatis terisi saat pilih titik, atau tempel link..."
          className="w-full px-3 py-2 rounded-xl border border-[#E7E5E4] text-[12.5px] focus:outline-none focus:border-[#C2410C]"
        />
        {mapsUrl.trim() && (
          <a
            href={mapsUrl.trim()}
            target="_blank"
            rel="noopener noreferrer"
            title="Buka di Google Maps"
            className="p-2 rounded-xl border border-[#E7E5E4] bg-white text-[#C2410C] hover:bg-orange-50 transition-colors shrink-0"
          >
            <ExternalLink className="w-4 h-4" />
          </a>
        )}
      </div>
    </div>
  );
}
