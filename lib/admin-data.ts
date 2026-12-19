// ============================================================
// Types
// ============================================================

export type InvoiceStatus = "Draft" | "Pending" | "DP" | "Paid" | "Cancelled";
export type PaymentMethod = "Cash" | "Bank Transfer" | "Credit Card" | "E-Wallet";
export type PaymentType = "Full" | "DP";
export type ItemType = "Paket Tour" | "Akomodasi" | "Kendaraan" | "Denda" | "Custom";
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

export const dummyInvoices: Invoice[] = [
  {
    id: "inv-demo-1",
    invoiceNumber: "INV-261217-101",
    customerName: "Budi Santoso",
    customerPhone: "081234567801",
    customerEmail: "budi@example.com",
    invoiceDate: "2026-12-17",
    dueDate: "2026-12-19",
    status: "Paid",
    paymentMethod: "Bank Transfer",
    paymentType: "Full",
    dpAmount: 0,
    dpDate: "",
    remainingAmount: 0,
    paidFull: true,
    notes: "Pengantaran Bandara Ngurah Rai (Terminal Kedatangan Domestik)",
    items: [
      {
        id: "item-demo-1a",
        type: "Kendaraan",
        name: "Toyota Innova Reborn",
        description: "Sewa 2 hari • Lepas Kunci [Plat: DK 1011 PB] [Lepas Kunci]",
        quantity: 2,
        price: 450000,
        subtotal: 900000,
      },
      {
        id: "item-demo-1b",
        type: "Ongkir" as any,
        name: "Ongkir / Biaya Pengantaran",
        description: "Biaya antar jemput kendaraan",
        quantity: 1,
        price: 50000,
        subtotal: 50000,
      },
    ],
    subtotal: 950000,
    discount: 0,
    tax: 0,
    grandTotal: 950000,
    expenses: [],
    totalExpense: 150000,
    netProfit: 800000,
    currency: "IDR",
  },
  {
    id: "inv-demo-2",
    invoiceNumber: "INV-261219-202",
    customerName: "Siti Rahma",
    customerPhone: "081398765432",
    customerEmail: "siti@example.com",
    invoiceDate: "2026-12-19",
    dueDate: "2026-12-22",
    status: "DP",
    paymentMethod: "Bank Transfer",
    paymentType: "DP",
    dpAmount: 500000,
    dpDate: "2026-12-19",
    remainingAmount: 475000,
    paidFull: false,
    notes: "Antar ke Lobby Hotel Mulia Nusa Dua",
    items: [
      {
        id: "item-demo-2a",
        type: "Kendaraan",
        name: "Toyota Hiace Commuter",
        description: "Sewa 3 hari • Lepas Kunci [Plat: DK 2022 AB] [Lepas Kunci]",
        quantity: 3,
        price: 300000,
        subtotal: 900000,
      },
      {
        id: "item-demo-2b",
        type: "Ongkir" as any,
        name: "Ongkir / Biaya Pengantaran",
        description: "Biaya antar jemput kendaraan",
        quantity: 1,
        price: 75000,
        subtotal: 75000,
      },
    ],
    subtotal: 975000,
    discount: 0,
    tax: 0,
    grandTotal: 975000,
    expenses: [],
    totalExpense: 0,
    netProfit: 500000,
    currency: "IDR",
  },
  {
    id: "inv-demo-3",
    invoiceNumber: "INV-261218-303",
    customerName: "Andi Wijaya",
    customerPhone: "085711223344",
    customerEmail: "andi@example.com",
    invoiceDate: "2026-12-24",
    dueDate: "2026-12-26",
    status: "Cancelled",
    paymentMethod: "Bank Transfer",
    paymentType: "DP",
    dpAmount: 200000,
    dpDate: "2026-12-18",
    remainingAmount: 700000,
    paidFull: false,
    notes: "Dibatalkan oleh customer — DP Rp 200.000 tetap masuk kas",
    items: [
      {
        id: "item-demo-3a",
        type: "Kendaraan",
        name: "Toyota Innova Reborn",
        description: "Sewa 2 hari • Lepas Kunci [Plat: DK 1012 PB] [Lepas Kunci]",
        quantity: 2,
        price: 450000,
        subtotal: 900000,
      },
    ],
    subtotal: 900000,
    discount: 0,
    tax: 0,
    grandTotal: 900000,
    expenses: [],
    totalExpense: 0,
    netProfit: 200000,
    currency: "IDR",
  },
];

export const dummyTourPackages: TourPackage[] = [
  { id: "pkg-001", name: "Paket Bali Utara 3D2N", location: "Singaraja, Lovina, Bedugul", duration: "3 Hari 2 Malam", price: 3500000, description: "Jelajahi keindahan Bali bagian utara dengan wisata ke pantai Lovina, Danau Beratan Bedugul, dan Kota Singaraja yang bersejarah.", facilities: ["Guide lokal", "Transport AC", "Breakfast", "Tiket masuk", "Dokumentasi"], imageUrl: "https://images.unsplash.com/photo-1537996194471-e657df975ab4?w=600", status: "Active" },
  { id: "pkg-002", name: "Paket Honeymoon Bali 4D3N", location: "Ubud, Seminyak, Nusa Dua", duration: "4 Hari 3 Malam", price: 12000000, description: "Paket bulan madu romantis dengan pengalaman tak terlupakan di Ubud, pantai eksklusif Seminyak, dan resort mewah Nusa Dua.", facilities: ["Villa private pool", "Candlelight dinner", "Spa couple", "Transport VIP", "Dokumentasi profesional"], imageUrl: "https://images.unsplash.com/photo-1604999333679-b86d54738315?w=600", status: "Active" },
  { id: "pkg-003", name: "Paket Bali Selatan 2D1N", location: "Kuta, Uluwatu, Jimbaran", duration: "2 Hari 1 Malam", price: 550000, description: "Tour singkat ke destinasi ikonik Bali Selatan: pantai Kuta, tebing Uluwatu, GWK Cultural Park, dan makan malam di Jimbaran.", facilities: ["Guide lokal", "Transport AC", "Tiket masuk", "Makan malam Jimbaran"], imageUrl: "https://images.unsplash.com/photo-1555400038-63f5ba517a47?w=600", status: "Active" },
];

export const dummyAccommodations: Accommodation[] = [
  { id: "acc-001", name: "Ubud Jungle Private Villa", type: "Villa", location: "Bali", pricePerNight: 1850000, discount: 10, description: "Villa tenang di tengah alam Ubud dengan kolam renang pribadi dan sarapan pagi.", facilities: ["Private Pool", "WiFi", "Breakfast", "AC"], imageUrl: "https://images.unsplash.com/photo-1582719478250-c89cae4dc85b?w=600", status: "Active" },
  { id: "acc-002", name: "Seminyak Beachfront Resort", type: "Resort", location: "Bali", pricePerNight: 2400000, discount: 0, description: "Resort tepi pantai Seminyak dengan akses langsung ke pantai dan sunset bar.", facilities: ["Beachfront", "Spa", "Pool", "Restaurant"], imageUrl: "https://images.unsplash.com/photo-1566073771259-6a8506099945?w=600", status: "Active" },
  { id: "acc-003", name: "Nusa Dua Family Hotel", type: "Hotel", location: "Bali", pricePerNight: 1100000, discount: 5, description: "Hotel keluarga nyaman dekat kawasan wisata Nusa Dua dan Tanjung Benoa.", facilities: ["Kids Club", "Pool", "Breakfast", "Parking"], imageUrl: "https://images.unsplash.com/photo-1520250497591-112f2f40a3f4?w=600", status: "Active" },
];

export const dummyVehicles: Vehicle[] = [
  {
    id: "veh-001",
    name: "Toyota Innova Reborn",
    type: "Car",
    brand: "Toyota",
    locations: ["Bali"],
    capacity: 7,
    totalUnits: 2,
    pricePerDay: 450000,
    driverIncluded: false,
    description: "Mobil keluarga nyaman untuk 7 penumpang, tersedia 2 unit siap jalan (lepas kunci atau dengan driver).",
    imageUrl: "https://images.unsplash.com/photo-1449965408869-eaa3f722e40d?w=600",
    status: "Active",
    priceSettings: JSON.stringify([
      { location: "Bali", priceSelfDrive: 450000, priceWithDriver: 650000, discount: 0, isActive: true },
      { __meta: true, plateNumbers: ["DK 1011 PB", "DK 1012 PB"], monthlyPrice: 9500000 },
    ]),
  },
  {
    id: "veh-002",
    name: "Toyota Hiace Commuter",
    type: "Mini Bus",
    brand: "Toyota",
    locations: ["Bali"],
    capacity: 14,
    totalUnits: 1,
    pricePerDay: 300000,
    driverIncluded: false,
    description: "Unit nyaman dan terawat dengan pilihan lepas kunci maupun dengan driver berpengalaman.",
    imageUrl: "https://images.unsplash.com/photo-1544620347-c4fd4a3d5957?w=600",
    status: "Active",
    priceSettings: JSON.stringify([
      { location: "Bali", priceSelfDrive: 300000, priceWithDriver: 550000, discount: 0, isActive: true },
      { __meta: true, plateNumbers: ["DK 2022 AB"], monthlyPrice: 6500000 },
    ]),
  },
  {
    id: "veh-003",
    name: "Isuzu Elf Medium",
    type: "Mini Bus",
    brand: "Isuzu",
    locations: ["Bali"],
    capacity: 16,
    totalUnits: 1,
    pricePerDay: 950000,
    driverIncluded: true,
    description: "Minibus medium untuk group 16 penumpang dengan driver, dilengkapi AC dan audio system.",
    imageUrl: "https://images.unsplash.com/photo-1570125909232-eb263c188f7e?w=600",
    status: "Active",
    priceSettings: JSON.stringify([
      { location: "Bali", priceSelfDrive: 0, priceWithDriver: 950000, discount: 0, isActive: true },
      { __meta: true, plateNumbers: ["DK 3033 CD"], monthlyPrice: 18000000 },
    ]),
  },
];

export const dummyGallery: GalleryItem[] = [
  { id: "gal-001", title: "Sunset di Tanah Lot", location: "Tabanan, Bali", imageUrl: "https://images.unsplash.com/photo-1537996194471-e657df975ab4?w=600", status: "Active" },
  { id: "gal-002", title: "Terasering Tegalalang", location: "Ubud, Bali", imageUrl: "https://images.unsplash.com/photo-1555400038-63f5ba517a47?w=600", status: "Active" },
  { id: "gal-003", title: "Pantai Kelingking", location: "Nusa Penida, Bali", imageUrl: "https://images.unsplash.com/photo-1604999333679-b86d54738315?w=600", status: "Active" },
];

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
