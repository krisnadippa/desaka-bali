// ============================================================
// Types
// ============================================================

export type InvoiceStatus = "Draft" | "Pending" | "DP" | "Paid" | "Cancelled";
export type PaymentMethod = "Cash" | "Bank Transfer" | "Credit Card" | "E-Wallet";
export type PaymentType = "Full" | "DP";
export type ItemType = "Paket Tour" | "Akomodasi" | "Kendaraan" | "Custom";
export type ExpenseCategory =
  | "Tour Cost"
  | "Vehicle Cost"
  | "Accommodation Cost"
  | "Driver Fee"
  | "Operational"
  | "Other";

export interface InvoiceItem {
  id: string;
  type: ItemType;
  name: string;
  description: string;
  quantity: number;
  price: number;
  subtotal: number;
}

export interface Expense {
  id: string;
  invoiceId: string;
  name: string;
  category: ExpenseCategory;
  amount: number;
  date: string;
  notes: string;
}

export interface Invoice {
  id: string;
  invoiceNumber: string;
  customerName: string;
  customerPhone: string;
  customerEmail: string;
  invoiceDate: string;
  dueDate: string;
  status: InvoiceStatus;
  paymentMethod: PaymentMethod;
  currency: string;
  paymentType: PaymentType;
  dpAmount: number;           // jumlah DP dibayar (0 jika Full)
  dpDate: string;             // tanggal DP dibayar
  remainingAmount: number;    // grandTotal - dpAmount
  paidFull: boolean;          // true jika sisa sudah dibayar
  paidRemainingDate?: string; // tanggal pelunasan sisa
  paidRemainingAmount?: number; // nominal pelunasan sisa
  notes: string;
  items: InvoiceItem[];
  subtotal: number;
  discount: number;
  tax: number;
  grandTotal: number;
  expenses: Expense[];
  totalExpense: number;
  netProfit: number;
}

export interface TourPackage {
  id: string;
  name: string;
  location: string;
  duration: string;
  price: number;
  priceSharing?: number;
  priceRules?: string | null;
  description: string;
  facilities: string[];
  imageUrl?: string;
  discount?: number;
  status: "Active" | "Inactive";
}

export interface Accommodation {
  id: string;
  name: string;
  type: "Hotel" | "Villa" | "Guest House" | "Resort";
  location: string;
  pricePerNight: number;
  facilities: string[];
  description: string;
  imageUrl?: string;
  discount?: number;
  status: "Active" | "Inactive";
}

export interface Vehicle {
  id: string;
  name: string;
  type: "Car" | "Mini Bus" | "Bus" | "Motorcycle";
  brand: string;
  locations: string[];
  capacity: number;
  totalUnits?: number;
  pricePerDay: number;
  driverIncluded: boolean;
  description: string;
  imageUrl?: string;
  discount?: number;
  status: "Active" | "Inactive";
  priceSettings?: string | null;
  facilities?: string[];
}

export interface GalleryItem {
  id: string;
  title: string;
  location: string;
  imageUrl?: string;
  status: "Active" | "Inactive";
}

export interface Wifi {
  id: string;
  name: string;
  type: string;
  locations: string[];
  price: number;
  discount?: number;
  description: string;
  features: string[];
  imageUrl?: string;
  status: "Active" | "Inactive";
  priceSettings?: string | null;
}

export interface Mice {
  id: string;
  name: string;
  location: string;
  capacity: number;
  price: number;
  discount?: number;
  description: string;
  facilities: string[];
  imageUrl?: string;
  status: "Active" | "Inactive";
}

export interface Bundle {
  id: string;
  name: string;
  description?: string;
  imageUrl?: string;
  originalPrice: number;
  discount: number;
  discountedPrice: number;
  locations: string[];
  includedItems: string[];
  status: "Active" | "Inactive";
}

export interface Customer {
  id: string;
  name: string;
  phone: string;
  email: string;
  totalOrders: number;
  totalSpent: number;
  lastOrder: string;
}

// ============================================================
// Dummy Data
// ============================================================

export const dummyInvoices: Invoice[] = [];

export const dummyTourPackages: TourPackage[] = [
  { id: "pkg-001", name: "Paket Bali Utara 3D2N", location: "Singaraja, Lovina, Bedugul", duration: "3 Hari 2 Malam", price: 3500000, description: "Jelajahi keindahan Bali bagian utara dengan wisata ke pantai Lovina, Danau Beratan Bedugul, dan Kota Singaraja yang bersejarah.", facilities: ["Guide lokal", "Transport AC", "Breakfast", "Tiket masuk", "Dokumentasi"], imageUrl: "https://images.unsplash.com/photo-1537996194471-e657df975ab4?w=600", status: "Active" },
  { id: "pkg-002", name: "Paket Honeymoon Bali 4D3N", location: "Ubud, Seminyak, Nusa Dua", duration: "4 Hari 3 Malam", price: 12000000, description: "Paket bulan madu romantis dengan pengalaman tak terlupakan di Ubud, pantai eksklusif Seminyak, dan resort mewah Nusa Dua.", facilities: ["Villa private pool", "Candlelight dinner", "Spa couple", "Transport VIP", "Dokumentasi profesional"], imageUrl: "https://images.unsplash.com/photo-1604999333679-b86d54738315?w=600", status: "Active" },
  { id: "pkg-003", name: "Paket Bali Selatan 2D1N", location: "Kuta, Uluwatu, Jimbaran", duration: "2 Hari 1 Malam", price: 550000, description: "Tour singkat ke destinasi ikonik Bali Selatan: pantai Kuta, tebing Uluwatu, GWK Cultural Park, dan makan malam di Jimbaran.", facilities: ["Guide lokal", "Transport AC", "Tiket masuk", "Makan malam Jimbaran"], imageUrl: "https://images.unsplash.com/photo-1555400038-63f5ba517a47?w=600", status: "Active" },
  { id: "pkg-004", name: "Paket Family Bali 5D4N", location: "Bali Lengkap", duration: "5 Hari 4 Malam", price: 2800000, description: "Paket wisata keluarga yang menyenangkan mencakup berbagai destinasi ramah anak di seluruh Bali.", facilities: ["Guide keluarga", "Transport minibus", "Penginapan", "Breakfast", "Aktivitas anak", "Tiket masuk"], imageUrl: "https://images.unsplash.com/photo-1537996194471-e657df975ab4?w=600", status: "Active" },
  { id: "pkg-005", name: "Paket Outing Perusahaan", location: "Bali", duration: "1 Hari", price: 850000, description: "Paket outing korporat dengan team building activities, wisata, dan makan bersama.", facilities: ["Koordinator event", "Transport bus", "Makan siang & malam", "Games & aktivitas", "MC profesional"], imageUrl: "https://images.unsplash.com/photo-1529156069898-49953e39b3ac?w=600", status: "Active" },
  { id: "pkg-006", name: "Paket Rafting & ATV Ubud", location: "Ubud", duration: "1 Hari", price: 450000, description: "Petualangan seru rafting di Sungai Ayung dan ATV di persawahan hijau Ubud.", facilities: ["Instruktur berpengalaman", "Perlengkapan safety", "Makan siang", "Transport", "Dokumentasi"], imageUrl: "https://images.unsplash.com/photo-1504019347908-b45f9b0b8dd5?w=600", status: "Inactive" },
];

export const dummyAccommodations: Accommodation[] = [];

export const dummyVehicles: Vehicle[] = [
  { id: "veh-001", name: "Toyota Innova Reborn", type: "Car", brand: "Toyota", locations: ["Bali"], capacity: 7, pricePerDay: 450000, driverIncluded: false, description: "Mobil keluarga nyaman untuk 7 penumpang, kondisi sangat baik dan terawat.", imageUrl: "https://images.unsplash.com/photo-1449965408869-eaa3f722e40d?w=600", status: "Active" },
  { id: "veh-002", name: "Toyota Hiace Commuter", type: "Mini Bus", brand: "Toyota", locations: ["Bali"], capacity: 14, pricePerDay: 800000, driverIncluded: true, description: "Minibus kapasitas 14 penumpang dengan driver berpengalaman, cocok untuk group tour.", imageUrl: "https://images.unsplash.com/photo-1544620347-c4fd4a3d5957?w=600", status: "Active" },
  { id: "veh-003", name: "Isuzu Elf Medium", type: "Mini Bus", brand: "Isuzu", locations: ["Yogyakarta"], capacity: 16, pricePerDay: 950000, driverIncluded: true, description: "Minibus medium untuk group 16 penumpang, dilengkapi AC dan audio system.", imageUrl: "https://images.unsplash.com/photo-1570125909232-eb263c188f7e?w=600", status: "Active" },
  { id: "veh-004", name: "Bus Pariwisata 40 Seat", type: "Bus", brand: "Mercedes-Benz", locations: ["Jakarta"], capacity: 40, pricePerDay: 1500000, driverIncluded: true, description: "Bus pariwisata besar kapasitas 40 penumpang untuk corporate event dan tour besar.", imageUrl: "https://images.unsplash.com/photo-1544620347-c4fd4a3d5957?w=600", status: "Active" },
  { id: "veh-005", name: "Honda PCX 160", type: "Motorcycle", brand: "Honda", locations: ["Bali"], capacity: 2, pricePerDay: 80000, driverIncluded: false, description: "Skuter modern untuk menjelajahi Bali secara mandiri, nyaman dan irit.", imageUrl: "https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=600", status: "Active" },
];

export const dummyGallery: GalleryItem[] = [];

export const dummyWifis: Wifi[] = [];

export const dummyMice: Mice[] = [];

export const dummyBundles: Bundle[] = [];

export const dummyCustomers: Customer[] = [];

// ============================================================
// Stats helpers
// ============================================================

export function getInvoiceCollectedRevenue(inv: {
  status?: string | null;
  paidFull?: boolean | null;
  dpAmount?: number | null;
  paidRemainingAmount?: number | null;
  grandTotal?: number | null;
}): number {
  const statusLower = String(inv.status || "").toLowerCase();
  if (Boolean(inv.paidFull) || statusLower === "paid" || statusLower === "lunas") {
    return Number(inv.grandTotal || 0);
  }
  const dpPaid = (Number(inv.dpAmount) || 0) + (Number(inv.paidRemainingAmount) || 0);
  if (dpPaid > 0) {
    return dpPaid;
  }
  return 0;
}

export function computeDashboardStats(invoices: Invoice[]) {
  const paid = invoices.filter((i) =>
    ["PAID", "Paid", "Lunas"].includes(i.status)
  );
  const pending = invoices.filter((i) =>
    ["PENDING", "Pending", "DP", "DRAFT", "Draft"].includes(i.status)
  );
  const revenueInvoices = invoices.filter((i) => getInvoiceCollectedRevenue(i) > 0);
  const totalRevenue = revenueInvoices.reduce(
    (s, i) => s + getInvoiceCollectedRevenue(i),
    0
  );
  const totalExpense = revenueInvoices.reduce(
    (s, i) => s + (Number(i.totalExpense) || 0),
    0
  );
  const netProfit = totalRevenue - totalExpense;

  return {
    totalOrders: invoices.length,
    totalRevenue,
    totalExpense,
    netProfit,
    paidInvoices: paid.length,
    pendingInvoices: pending.length,
  };
}

export const monthlyChartData = [
  { month: "Jan", revenue: 0, expense: 0 },
  { month: "Feb", revenue: 0, expense: 0 },
  { month: "Mar", revenue: 0, expense: 0 },
  { month: "Apr", revenue: 0, expense: 0 },
  { month: "May", revenue: 0, expense: 0 },
  { month: "Jun", revenue: 0, expense: 0 },
  { month: "Jul", revenue: 0, expense: 0 },
  { month: "Aug", revenue: 0, expense: 0 },
  { month: "Sep", revenue: 0, expense: 0 },
  { month: "Oct", revenue: 0, expense: 0 },
  { month: "Nov", revenue: 0, expense: 0 },
  { month: "Dec", revenue: 0, expense: 0 },
];

export const formatRupiah = (amount: number): string => {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);
};

export const formatCurrency = (amount: number, currency: string = "IDR"): string => {
  try {
    return new Intl.NumberFormat(currency === "IDR" ? "id-ID" : "en-US", {
      style: "currency",
      currency: currency,
      minimumFractionDigits: 0,
      maximumFractionDigits: currency === "IDR" ? 0 : 2,
    }).format(amount);
  } catch (e) {
    return `${currency} ${amount.toLocaleString()}`;
  }
};

export const formatNumber = (n: number): string =>
  new Intl.NumberFormat("id-ID").format(n);

export const formatDate = (date: Date | string | null): string => {
  if (!date) return "";
  const d = typeof date === "string" ? new Date(date) : date;
  if (isNaN(d.getTime())) return String(date);
  return d.toLocaleDateString("en-US", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
};

export const formatDateInput = (date: Date | string | null): string => {
  if (!date) return "";
  const d = typeof date === "string" ? new Date(date) : date;
  if (isNaN(d.getTime())) return String(date);
  return d.toISOString().split("T")[0];
};
