"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ArrowLeft, Car, PlusCircle, Search, Trash2, Wallet } from "lucide-react";
import Button from "@/components/admin/Button";
import { CurrencyInput } from "@/components/admin/FormFields";
import { formatRupiah } from "@/lib/admin-data";

type OpExpenseCategory = "Gaji" | "Angsuran" | "Sparepart / Service" | "Biaya Lain-lain";

const OP_CATEGORIES: OpExpenseCategory[] = [
  "Gaji",
  "Angsuran",
  "Sparepart / Service",
  "Biaya Lain-lain",
];

interface FleetVehicle {
  id: string;
  name: string;
  type?: string;
  plateNumbers?: string[];
}

interface OperationalExpenseRecord {
  id: string;
  category: string;
  title: string;
  amount: number;
  date: string | Date;
  vehicleId?: string | null;
  vehicleName?: string | null;
  plateNumber?: string | null;
  notes?: string | null;
}

export default function ExpensesClient({
  vehicles = [],
  initialExpenses = [],
}: {
  vehicles?: FleetVehicle[];
  initialExpenses?: OperationalExpenseRecord[];
}) {
  const [expenses, setExpenses] = useState<OperationalExpenseRecord[]>(initialExpenses);
  const [category, setCategory] = useState<OpExpenseCategory>("Sparepart / Service");
  const [title, setTitle] = useState("");
  const [amount, setAmount] = useState<number>(0);
  const [date, setDate] = useState(() => new Date().toISOString().split("T")[0]);
  const [vehicleId, setVehicleId] = useState("");
  const [plateNumber, setPlateNumber] = useState("");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);

  const [filterCat, setFilterCat] = useState("All");
  const [search, setSearch] = useState("");

  const selectedVehicle = useMemo(
    () => vehicles.find((v) => v.id === vehicleId) || null,
    [vehicles, vehicleId]
  );

  const isVehicleCategory =
    category === "Angsuran" || category === "Sparepart / Service";

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      alert("Judul / keterangan pengeluaran wajib diisi.");
      return;
    }
    if (!amount || amount <= 0) {
      alert("Nominal pengeluaran harus lebih dari 0.");
      return;
    }
    if (isVehicleCategory && !vehicleId) {
      alert("Silakan pilih kendaraan untuk kategori Angsuran atau Sparepart / Service.");
      return;
    }

    setSaving(true);
    try {
      const res = await fetch("/api/admin/operational-expenses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          category,
          title: title.trim(),
          amount,
          date,
          vehicleId: isVehicleCategory ? vehicleId : null,
          vehicleName: isVehicleCategory ? selectedVehicle?.name || null : null,
          plateNumber: isVehicleCategory ? plateNumber.trim().toUpperCase() || null : null,
          notes: notes.trim() || null,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        alert(json.error || "Gagal menyimpan pengeluaran.");
        return;
      }
      setExpenses((prev) => [json.item, ...prev]);
      setTitle("");
      setAmount(0);
      setNotes("");
      if (!isVehicleCategory) {
        setVehicleId("");
        setPlateNumber("");
      }
    } catch {
      alert("Terjadi kesalahan koneksi saat menyimpan.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Hapus catatan pengeluaran ini?")) return;
    setExpenses((prev) => prev.filter((item) => item.id !== id));
    try {
      await fetch(`/api/admin/operational-expenses?id=${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
    } catch {
      alert("Gagal menghapus pengeluaran.");
    }
  };

  const totals = useMemo(() => {
    const t = { gaji: 0, angsuran: 0, sparepart: 0, lainnya: 0 };
    for (const exp of expenses) {
      const amt = Number(exp.amount || 0);
      if (exp.category === "Gaji") t.gaji += amt;
      else if (exp.category === "Angsuran") t.angsuran += amt;
      else if (exp.category === "Sparepart / Service") t.sparepart += amt;
      else t.lainnya += amt;
    }
    return t;
  }, [expenses]);

  const filteredExpenses = useMemo(() => {
    const q = search.trim().toLowerCase();
    return expenses.filter((exp) => {
      if (filterCat !== "All" && exp.category !== filterCat) return false;
      if (q) {
        const match =
          exp.title.toLowerCase().includes(q) ||
          (exp.vehicleName || "").toLowerCase().includes(q) ||
          (exp.plateNumber || "").toLowerCase().includes(q) ||
          (exp.notes || "").toLowerCase().includes(q);
        if (!match) return false;
      }
      return true;
    });
  }, [expenses, filterCat, search]);

  return (
    <div className="space-y-6 pb-12">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-[20px] font-bold text-slate-800">Input Pengeluaran</h1>
          <p className="text-[13px] text-slate-500 mt-0.5">
            Catat pengeluaran Gaji, Biaya Lain-lain, serta Angsuran &amp; Sparepart per unit kendaraan
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link href="/admin/reports?type=vehicle">
            <Button variant="outline" icon={<Car size={15} />}>
              Lihat Report Kendaraan
            </Button>
          </Link>
          <Link href="/admin/reports">
            <Button variant="outline" icon={<ArrowLeft size={15} />}>
              Report Semua
            </Button>
          </Link>
        </div>
      </div>

      {/* Ringkasan */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-indigo-100 bg-indigo-50/50 p-4">
          <p className="text-[11px] font-bold uppercase tracking-wider text-indigo-500 mb-1">
            Total Gaji (Terpisah)
          </p>
          <p className="text-[17px] font-extrabold text-indigo-700 tabular-nums">
            {formatRupiah(totals.gaji)}
          </p>
        </div>
        <div className="rounded-2xl border border-amber-100 bg-amber-50/50 p-4">
          <p className="text-[11px] font-bold uppercase tracking-wider text-amber-600 mb-1">
            Total Angsuran Kendaraan
          </p>
          <p className="text-[17px] font-extrabold text-amber-700 tabular-nums">
            {formatRupiah(totals.angsuran)}
          </p>
        </div>
        <div className="rounded-2xl border border-rose-100 bg-rose-50/50 p-4">
          <p className="text-[11px] font-bold uppercase tracking-wider text-rose-500 mb-1">
            Total Sparepart / Service
          </p>
          <p className="text-[17px] font-extrabold text-rose-700 tabular-nums">
            {formatRupiah(totals.sparepart)}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1">
            Biaya Lain-lain (Terpisah)
          </p>
          <p className="text-[17px] font-extrabold text-slate-800 tabular-nums">
            {formatRupiah(totals.lainnya)}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Form Input */}
        <form
          onSubmit={handleSave}
          className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-4"
        >
          <div className="flex items-center gap-2 pb-3 border-b border-slate-100">
            <Wallet size={17} className="text-orange-600" />
            <h2 className="text-[15px] font-bold text-slate-800">Tambah Pengeluaran Baru</h2>
          </div>

          <div>
            <label className="block text-[12.5px] font-semibold text-slate-700 mb-1.5">
              Kategori Pengeluaran
            </label>
            <div className="grid grid-cols-2 gap-2">
              {OP_CATEGORIES.map((cat) => {
                const active = category === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategory(cat)}
                    className={`px-3 py-2.5 rounded-xl border text-[12.5px] font-semibold text-left transition-all cursor-pointer ${
                      active
                        ? "border-orange-500 bg-orange-50 text-orange-700 ring-1 ring-orange-500"
                        : "border-slate-200 bg-white text-slate-600 hover:border-slate-300"
                    }`}
                  >
                    {cat}
                  </button>
                );
              })}
            </div>
            <p className="text-[11px] text-slate-400 mt-1.5">
              {isVehicleCategory
                ? "Wajib pilih kendaraan & plat DK agar otomatis terakumulasi di laporan tiap unit."
                : "Tercatat terpisah di pengeluaran umum (tidak masuk ke biaya per kendaraan)."}
            </p>
          </div>

          {isVehicleCategory && (
            <div className="space-y-3 p-3.5 rounded-xl bg-orange-50/50 border border-orange-100">
              <div>
                <label className="block text-[12px] font-semibold text-slate-700 mb-1">
                  Pilih Kendaraan *
                </label>
                <select
                  value={vehicleId}
                  onChange={(e) => {
                    setVehicleId(e.target.value);
                    setPlateNumber("");
                  }}
                  className="w-full px-3 py-2 text-[13px] border border-slate-300 rounded-lg bg-white focus:outline-none focus:border-orange-500"
                >
                  <option value="">-- Pilih Kendaraan --</option>
                  {vehicles.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[12px] font-semibold text-slate-700 mb-1">
                  Plat Nomor (DK)
                </label>
                {selectedVehicle && (selectedVehicle.plateNumbers || []).length > 0 ? (
                  <select
                    value={plateNumber}
                    onChange={(e) => setPlateNumber(e.target.value)}
                    className="w-full px-3 py-2 text-[13px] font-mono border border-slate-300 rounded-lg bg-white focus:outline-none focus:border-orange-500"
                  >
                    <option value="">Semua / Umum Unit Ini</option>
                    {(selectedVehicle.plateNumbers || []).map((p, idx) => (
                      <option key={`${p}-${idx}`} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    type="text"
                    value={plateNumber}
                    onChange={(e) => setPlateNumber(e.target.value.toUpperCase())}
                    placeholder="Contoh: DK 1234 AB"
                    className="w-full px-3 py-2 text-[13px] font-mono border border-slate-300 rounded-lg bg-white focus:outline-none focus:border-orange-500"
                  />
                )}
              </div>
            </div>
          )}

          <div>
            <label className="block text-[12.5px] font-semibold text-slate-700 mb-1">
              Keterangan / Judul Pengeluaran *
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={
                category === "Gaji"
                  ? "Contoh: Gaji Driver & Admin Bulan Ini"
                  : category === "Angsuran"
                    ? "Contoh: Cicilan Leasing Bulan ke-12"
                    : category === "Sparepart / Service"
                      ? "Contoh: Ganti Oli, Ban & Service Rutin"
                      : "Contoh: Listrik Kantor, WiFi & Operasional"
              }
              className="w-full px-3 py-2 text-[13px] border border-slate-300 rounded-lg focus:outline-none focus:border-orange-500"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <CurrencyInput label="Nominal (Rp) *" value={amount} onChange={setAmount} />
            <div>
              <label className="block text-[12.5px] font-semibold text-slate-700 mb-1">
                Tanggal *
              </label>
              <input
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full px-3 py-2 text-[13px] border border-slate-300 rounded-lg focus:outline-none focus:border-orange-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-[12.5px] font-semibold text-slate-700 mb-1">
              Catatan (Opsional)
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Detail tambahan, nama bengkel, atau no. nota..."
              className="w-full px-3 py-2 text-[13px] border border-slate-300 rounded-lg focus:outline-none focus:border-orange-500"
            />
          </div>

          <Button
            type="submit"
            icon={<PlusCircle size={15} />}
            className="w-full"
            disabled={saving}
          >
            {saving ? "Menyimpan..." : "Simpan Pengeluaran"}
          </Button>
        </form>

        {/* Riwayat Table */}
        <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="p-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <h2 className="text-[14.5px] font-bold text-slate-800">
              Riwayat Pengeluaran ({filteredExpenses.length})
            </h2>
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search
                  size={14}
                  className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400"
                />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Cari ket / mobil / DK..."
                  className="pl-8 pr-3 py-1.5 text-[12.5px] border border-slate-300 rounded-lg focus:outline-none focus:border-orange-500"
                />
              </div>
              <select
                value={filterCat}
                onChange={(e) => setFilterCat(e.target.value)}
                className="px-2.5 py-1.5 text-[12.5px] border border-slate-300 rounded-lg bg-white focus:outline-none focus:border-orange-500"
              >
                <option value="All">Semua Kategori</option>
                {OP_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200">
                  {["Tanggal", "Kategori", "Keterangan", "Kendaraan / DK", "Nominal", "Aksi"].map(
                    (h) => (
                      <th
                        key={h}
                        className="text-left px-3 py-2.5 text-[10px] font-bold uppercase tracking-wider text-slate-400 whitespace-nowrap"
                      >
                        {h}
                      </th>
                    )
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredExpenses.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-10 text-center text-[13px] text-slate-400">
                      Belum ada catatan pengeluaran.
                    </td>
                  </tr>
                ) : (
                  filteredExpenses.map((exp) => {
                    const expDateStr = new Date(exp.date).toISOString().split("T")[0];
                    const catBadge =
                      exp.category === "Gaji"
                        ? "bg-indigo-50 text-indigo-700 border-indigo-200"
                        : exp.category === "Angsuran"
                          ? "bg-amber-50 text-amber-700 border-amber-200"
                          : exp.category === "Sparepart / Service"
                            ? "bg-rose-50 text-rose-700 border-rose-200"
                            : "bg-slate-100 text-slate-700 border-slate-200";
                    return (
                      <tr key={exp.id} className="hover:bg-slate-50/50 transition-colors">
                        <td className="px-3 py-2.5 text-[11.5px] text-slate-500 whitespace-nowrap">
                          {expDateStr}
                        </td>
                        <td className="px-3 py-2.5 whitespace-nowrap">
                          <span
                            className={`text-[10.5px] font-semibold px-2 py-0.5 rounded-full border ${catBadge}`}
                          >
                            {exp.category}
                          </span>
                        </td>
                        <td className="px-3 py-2.5 text-[12px] font-medium text-slate-800">
                          <div>{exp.title}</div>
                          {exp.notes && (
                            <div className="text-[11px] text-slate-400 line-clamp-1">
                              {exp.notes}
                            </div>
                          )}
                        </td>
                        <td className="px-3 py-2.5 text-[11.5px] text-slate-600 whitespace-nowrap">
                          {exp.vehicleName ? (
                            <div className="flex flex-col gap-0.5">
                              <span className="font-medium text-slate-700">{exp.vehicleName}</span>
                              {exp.plateNumber && (
                                <span className="inline-block w-fit text-[10px] font-mono font-semibold px-1.5 py-0.5 rounded bg-slate-100 border border-slate-200 text-slate-700">
                                  {exp.plateNumber}
                                </span>
                              )}
                            </div>
                          ) : (
                            <span className="text-slate-400 italic">Umum</span>
                          )}
                        </td>
                        <td className="px-3 py-2.5 text-[12px] font-bold text-rose-600 whitespace-nowrap tabular-nums">
                          {formatRupiah(exp.amount).replace(",00", "")}
                        </td>
                        <td className="px-3 py-2.5">
                          <button
                            type="button"
                            onClick={() => handleDelete(exp.id)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                            title="Hapus"
                          >
                            <Trash2 size={14} />
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
