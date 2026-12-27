"use client";

import { useState } from "react";
import { Globe, MapPin, PlusCircle, Trash2 } from "lucide-react";
import Button from "@/components/admin/Button";
import { useToast } from "@/components/admin/Toast";
import type { DestinationCityRecord } from "@/lib/destination-cities";

export default function DestinationCitiesClient({
  initialCities,
}: {
  initialCities: DestinationCityRecord[];
}) {
  const { showToast } = useToast();
  const [cities, setCities] = useState<DestinationCityRecord[]>(initialCities);
  const [newName, setNewName] = useState("");
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newName.trim();
    if (!clean) return;
    setSaving(true);
    try {
      const res = await fetch("/api/admin/destination-cities", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: clean }),
      });
      const json = await res.json();
      if (!res.ok) {
        showToast(json?.error || "Gagal menambah destinasi", "error");
        return;
      }
      if (json.item) {
        setCities((prev) => {
          const exists = prev.some((c) => c.id === json.item.id);
          return exists
            ? prev.map((c) => (c.id === json.item.id ? json.item : c))
            : [...prev, json.item];
        });
      }
      setNewName("");
      showToast(`Destinasi "${clean}" berhasil ditambahkan.`, "success");
    } catch {
      showToast("Terjadi kesalahan saat menyimpan.", "error");
    } finally {
      setSaving(false);
    }
  };

  const handleToggle = async (city: DestinationCityRecord) => {
    setBusyId(city.id);
    try {
      const res = await fetch("/api/admin/destination-cities", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: city.id, isActive: !city.isActive }),
      });
      const json = await res.json();
      if (!res.ok) {
        showToast(json?.error || "Gagal memperbarui status", "error");
        return;
      }
      setCities((prev) =>
        prev.map((c) => (c.id === city.id ? { ...c, isActive: !city.isActive } : c))
      );
      showToast(
        `${city.name} ${!city.isActive ? "diaktifkan" : "dinonaktifkan"}.`,
        "success"
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (city: DestinationCityRecord) => {
    setBusyId(city.id);
    try {
      const res = await fetch(
        `/api/admin/destination-cities?id=${encodeURIComponent(city.id)}`,
        { method: "DELETE" }
      );
      if (!res.ok) {
        const json = await res.json().catch(() => ({}));
        showToast(json?.error || "Gagal menghapus destinasi", "error");
        return;
      }
      setCities((prev) => prev.filter((c) => c.id !== city.id));
      showToast(`Destinasi "${city.name}" dihapus.`, "success");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="text-[20px] font-bold text-slate-800 flex items-center gap-2">
          <Globe size={20} className="text-orange-600" />
          Pengaturan Kota / Destinasi
        </h1>
        <p className="text-[13px] text-slate-500 mt-0.5">
          Hanya kota atau destinasi yang berstatus <strong>Aktif</strong> di sini yang akan tampil sebagai pilihan filter di halaman <strong>Destinations</strong> (`/destinasi`) dan dropdown lokasi Paket Tour.
        </p>
      </div>

      {/* Form Tambah */}
      <form
        onSubmit={handleAdd}
        className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 flex flex-col sm:flex-row gap-3"
      >
        <input
          type="text"
          value={newName}
          onChange={(e) => setNewName(e.target.value)}
          placeholder="Tambah kota / destinasi baru (mis. Bali, Nusa Penida, Labuan Bajo)..."
          className="flex-1 px-3.5 py-2.5 text-[13.5px] border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-400"
        />
        <Button type="submit" loading={saving} icon={<PlusCircle size={15} />}>
          Tambah Destinasi
        </Button>
      </form>

      {/* Daftar Kota */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
          <span className="text-[13px] font-bold text-slate-700">
            Daftar Destinasi ({cities.length})
          </span>
          <span className="text-[11.5px] text-slate-400">
            {cities.filter((c) => c.isActive).length} aktif ditampilkan
          </span>
        </div>

        <div className="divide-y divide-slate-100">
          {cities.length === 0 ? (
            <div className="p-8 text-center text-[13.5px] text-slate-400">
              Belum ada kota/destinasi. Tambahkan di atas.
            </div>
          ) : (
            cities.map((city) => (
              <div
                key={city.id}
                className="px-5 py-3.5 flex items-center justify-between gap-4 hover:bg-slate-50/60 transition-colors"
              >
                <div className="flex items-center gap-3">
                  <span className="w-8 h-8 rounded-lg bg-orange-50 text-orange-600 flex items-center justify-center shrink-0">
                    <MapPin size={15} />
                  </span>
                  <div>
                    <p className="text-[14px] font-semibold text-slate-800">{city.name}</p>
                    <p className="text-[11.5px] text-slate-400">
                      {city.isActive ? "Ditampilkan di halaman Destinations" : "Disembunyikan"}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={busyId === city.id}
                    onClick={() => handleToggle(city)}
                    className={`px-3 py-1 rounded-full text-[11.5px] font-semibold border transition-colors cursor-pointer ${
                      city.isActive
                        ? "bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100"
                        : "bg-slate-100 text-slate-500 border-slate-200 hover:bg-slate-200"
                    }`}
                  >
                    {city.isActive ? "Aktif" : "Nonaktif"}
                  </button>
                  <button
                    type="button"
                    disabled={busyId === city.id}
                    onClick={() => handleDelete(city)}
                    className="p-1.5 rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600 transition-colors cursor-pointer"
                    title="Hapus"
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
