export type DamageView = "front" | "back" | "left" | "right";

export interface DamageMarker {
  x: number;
  y: number;
  view: DamageView;
}

export interface ChecklistItem {
  id: string;
  label: string;
  checked: boolean;
}

export type VehicleFuelType = "petrol" | "ev";

export interface RentalFormData {
  // Data Penyewa
  renterName: string;
  idType: string;
  idNumber: string;
  phone: string;
  email: string;
  address: string;

  // Data Kendaraan & Pengantaran
  vehicleId: string;
  vehicleName: string;
  policeNumber: string;
  deliveryLocation?: string;
  mapsUrl?: string;

  // Jadwal Sewa
  startDate: string;
  startTime: string;
  flightArrival: string;
  endDate: string;
  endTime: string;
  flightDeparture: string;

  // Keuangan
  dailyRate: number;
  durationDays: number;
  durationHours: number;
  totalCharge: number;
  additionalCharge: number;
  lateFee?: number;
  lateNote?: string;
  discount: number;
  totalRental: number;
  deposit: number;
  amountPaidNow: number;
  totalPayment: number;
  balanceDue: number;
  balance: number;

  // Kondisi Kendaraan
  damageMarkers: DamageMarker[];
  vehicleType: VehicleFuelType;
  fuelLevel: number;
  checklist: ChecklistItem[];
  rentalRules?: string[];

  // Dokumen & Tanda Tangan
  signatureRental: string;
  signatureRenter: string;
  ktpPhotos: string[];
  carPhotos: string[];

  // Metadata
  invoiceId?: string;
  invoiceNumber: string;
  dashboardVersion: string;
  returned?: boolean;
  cancelled?: boolean;
}

export interface RentalContractRecord {
  id: string;
  data: RentalFormData;
  createdAt: string;
  expiresAt?: string | null;
}

export const DEFAULT_CHECKLIST: ChecklistItem[] = [
  { id: "stnk", label: "STNK", checked: true },
  { id: "charging-cable", label: "Kabel Charging", checked: false },
  { id: "jack-wrench", label: "Dongkrak & Kunci Roda", checked: true },
  { id: "spare-tire", label: "Ban Serep", checked: true },
];

export const DEFAULT_RENTAL_RULES: string[] = [
  "Penyewa wajib memiliki SIM A / SIM C yang masih berlaku dan identitas asli (KTP/Passport) sebagai jaminan verifikasi.",
  "Kendaraan hanya boleh digunakan di area yang disepakati dan dilarang keras digunakan untuk tindak melanggar hukum atau balap liar.",
  "Dilarang memindahtangankan, menggadaikan, atau menyewakan kembali kendaraan kepada pihak ketiga tanpa persetujuan tertulis dari Desaka.",
  "Keterlambatan pengembalian kendaraan dikenakan biaya overtime sesuai tarif yang berlaku per jam/hari.",
  "Kerusakan bodi, kelengkapan, maupun kehilangan akibat kelalaian penyewa menjadi tanggung jawab penuh penyewa.",
  "Level BBM / baterai saat pengembalian wajib sama dengan kondisi saat serah terima awal.",
];

export function generateContractId(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let result = "";
  for (let i = 0; i < 8; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return result;
}

export function generateInvoiceNumber(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  const rand = Math.floor(1000 + Math.random() * 9000);
  return `INV-${y}${m}${d}-${rand}`;
}

export function createDefaultRentalFormData(): RentalFormData {
  const today = new Date();
  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 1);

  const fmt = (d: Date) => d.toISOString().split("T")[0];

  return {
    invoiceId: "",
    renterName: "",
    idType: "KTP",
    idNumber: "",
    phone: "",
    email: "",
    address: "",

    vehicleId: "",
    vehicleName: "",
    policeNumber: "",
    deliveryLocation: "",
    mapsUrl: "",

    startDate: fmt(today),
    startTime: "09:00",
    flightArrival: "",
    endDate: fmt(tomorrow),
    endTime: "09:00",
    flightDeparture: "",

    dailyRate: 0,
    durationDays: 1,
    durationHours: 0,
    totalCharge: 0,
    additionalCharge: 0,
    discount: 0,
    totalRental: 0,
    deposit: 0,
    amountPaidNow: 0,
    totalPayment: 0,
    balanceDue: 0,
    balance: 0,

    damageMarkers: [],
    vehicleType: "petrol",
    fuelLevel: 100,
    checklist: DEFAULT_CHECKLIST.map((item) => ({ ...item })),
    rentalRules: [...DEFAULT_RENTAL_RULES],

    signatureRental: "",
    signatureRenter: "",
    ktpPhotos: [],
    carPhotos: [],

    invoiceNumber: generateInvoiceNumber(),
    dashboardVersion: "desaka-v1",
  };
}

export function calculateRentalFinancials(input: {
  startDate: string;
  startTime: string;
  endDate: string;
  endTime: string;
  dailyRate: number;
  additionalCharge: number;
  lateFee?: number;
  discount: number;
  deposit: number;
  amountPaidNow: number;
}) {
  let rawDays = 1;
  let extraHours = 0;

  if (input.startDate && input.endDate) {
    const start = new Date(`${input.startDate}T${input.startTime || "00:00"}:00`);
    const end = new Date(`${input.endDate}T${input.endTime || "00:00"}:00`);
    const diffMs = end.getTime() - start.getTime();
    if (!Number.isNaN(diffMs) && diffMs > 0) {
      const totalHours = Math.floor(diffMs / (1000 * 60 * 60));
      const fullDays = Math.floor(totalHours / 24);
      const remHours = totalHours % 24;
      // Sisa jam > 0 dibulatkan ke 1 hari
      rawDays = Math.max(1, fullDays + (remHours > 0 ? 1 : 0));
      extraHours = remHours;
    } else if (!Number.isNaN(diffMs) && diffMs === 0) {
      rawDays = 1;
      extraHours = 0;
    }
  }

  const dailyRate = Math.max(0, Number(input.dailyRate) || 0);
  const additionalCharge = Math.max(0, Number(input.additionalCharge) || 0);
  const lateFee = Math.max(0, Number(input.lateFee) || 0);
  const discount = Math.max(0, Number(input.discount) || 0);
  const deposit = Math.max(0, Number(input.deposit) || 0);
  const amountPaidNow = Math.max(0, Number(input.amountPaidNow) || 0);

  const totalCharge = dailyRate * rawDays;
  const totalRental = Math.max(0, totalCharge + additionalCharge + lateFee - discount);
  const totalPayment = totalRental + deposit;
  const balanceDue = Math.max(0, totalPayment - amountPaidNow);

  return {
    durationDays: rawDays,
    durationHours: extraHours,
    totalCharge,
    totalRental,
    totalPayment,
    balanceDue,
    balance: balanceDue,
  };
}

export function formatWhatsAppNumber(phone: string): string {
  const digits = phone.replace(/[^\d+]/g, "");
  if (!digits) return "";
  if (digits.startsWith("+")) return digits.slice(1);
  if (digits.startsWith("08")) return `62${digits.slice(1)}`;
  if (digits.startsWith("0")) return `62${digits.slice(1)}`;
  return digits;
}

export function formatIDR(amount: number): string {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount || 0);
}

export function calculateLateFee(
  endDate: string,
  endTime: string,
  dailyRate: number
): {
  isOverdue: boolean;
  lateHours: number;
  suggestedFee: number;
  breakdownText: string;
} {
  if (!endDate || !/^\d{4}-\d{2}-\d{2}$/.test(endDate)) {
    return { isOverdue: false, lateHours: 0, suggestedFee: 0, breakdownText: "" };
  }
  const normalizedTime = (endTime || "09:00").trim().replace(".", ":").slice(0, 5);
  const dueMs = new Date(`${endDate}T${normalizedTime}:00+08:00`).getTime();
  if (Number.isNaN(dueMs)) {
    return { isOverdue: false, lateHours: 0, suggestedFee: 0, breakdownText: "" };
  }
  const diffMs = Date.now() - dueMs;
  if (diffMs <= 0) {
    return { isOverdue: false, lateHours: 0, suggestedFee: 0, breakdownText: "" };
  }

  const lateHours = Math.max(1, Math.ceil(diffMs / (1000 * 60 * 60)));
  const safeRate = Math.max(0, Number(dailyRate || 0));
  const fullDays = Math.floor(lateHours / 24);
  const remHours = lateHours % 24;
  const remFee =
    remHours > 6 ? safeRate : Math.round(remHours * 0.1 * safeRate);
  const suggestedFee = fullDays * safeRate + remFee;

  let breakdownText = "";
  if (fullDays > 0 && remHours > 6) {
    breakdownText = `Terlambat ${lateHours} jam (${fullDays + 1} hari penuh)`;
  } else if (fullDays > 0 && remHours > 0) {
    breakdownText = `Terlambat ${lateHours} jam (${fullDays} hari + ${remHours} jam × 10%)`;
  } else if (fullDays > 0) {
    breakdownText = `Terlambat ${lateHours} jam (${fullDays} hari)`;
  } else if (remHours > 6) {
    breakdownText = `Terlambat ${lateHours} jam (> 6 jam = 1 hari sewa)`;
  } else {
    breakdownText = `Terlambat ${lateHours} jam (${remHours} × 10% tarif harian)`;
  }

  return {
    isOverdue: true,
    lateHours,
    suggestedFee,
    breakdownText,
  };
}

export async function compressImageToBase64(
  file: File,
  maxWidth = 800,
  quality = 0.65
): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Gagal membaca file gambar"));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("File bukan gambar yang valid"));
      img.onload = () => {
        const scale = Math.min(1, maxWidth / img.width);
        const width = Math.round(img.width * scale);
        const height = Math.round(img.height * scale);
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(reader.result as string);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL("image/jpeg", quality));
      };
      img.src = reader.result as string;
    };
    reader.readAsDataURL(file);
  });
}

export function buildContractDataFromInvoiceOrBooking(input: {
  invoiceId: string;
  invoiceNumber: string;
  customerName: string;
  customerPhone?: string;
  customerEmail?: string;
  deliveryLocation?: string;
  mapsUrl?: string;
  vehicleId?: string;
  vehicleName: string;
  policeNumber?: string;
  startDate: string;
  startTime: string;
  endDate: string;
  endTime: string;
  dailyRate: number;
  additionalCharge?: number;
  discount?: number;
  amountPaidNow?: number;
}): RentalFormData {
  const base = createDefaultRentalFormData();
  const financials = calculateRentalFinancials({
    startDate: input.startDate,
    startTime: input.startTime || "09:00",
    endDate: input.endDate || input.startDate,
    endTime: input.endTime || "09:00",
    dailyRate: Number(input.dailyRate || 0),
    additionalCharge: Number(input.additionalCharge || 0),
    discount: Number(input.discount || 0),
    deposit: 0,
    amountPaidNow: Number(input.amountPaidNow || 0),
  });
  return {
    ...base,
    invoiceId: input.invoiceId,
    invoiceNumber: input.invoiceNumber,
    renterName: input.customerName,
    phone: input.customerPhone || "",
    email: input.customerEmail || "",
    address: input.deliveryLocation || "",
    deliveryLocation: input.deliveryLocation || "",
    mapsUrl: input.mapsUrl || "",
    vehicleId: input.vehicleId || "",
    vehicleName: input.vehicleName,
    policeNumber: input.policeNumber || "",
    startDate: input.startDate,
    startTime: input.startTime || "09:00",
    endDate: input.endDate || input.startDate,
    endTime: input.endTime || "09:00",
    dailyRate: Number(input.dailyRate || 0),
    additionalCharge: Number(input.additionalCharge || 0),
    discount: Number(input.discount || 0),
    amountPaidNow: Number(input.amountPaidNow || 0),
    ...financials,
  };
}
