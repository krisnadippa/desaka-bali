import fs from "fs";
import path from "path";
import prisma, { isDatabaseEnabled } from "./prisma";

export type BookingStatus = "Pending" | "Approved" | "Rejected" | "Cancelled";
export type BookingPaymentStatus = "Pending" | "DP" | "Paid" | "Cancelled";

export interface BookingRecord {
  id: string;
  bookingCode: string;
  customerName: string;
  customerPhone: string;
  deliveryLocation: string;
  mapsUrl?: string | null;
  vehicleId: string;
  vehicleName: string;
  startDate: string;
  pickupTime: string;
  endDate: string;
  returnTime: string;
  durationDays: number;
  dailyRate: number;
  totalPrice: number;
  notes?: string | null;
  serviceMode?: "self_drive" | "with_driver";
  status: BookingStatus;
  paymentStatus?: BookingPaymentStatus;
  paidAmount?: number;
  invoiceId?: string | null;
  invoiceNumber?: string | null;
  createdAt: string;
}

const LOCAL_BOOKINGS_PATH = path.join(process.cwd(), ".local-bookings.json");
const globalForLocalBookings = globalThis as unknown as {
  __localBookings?: BookingRecord[];
};

function readLocalBookings(): BookingRecord[] {
  try {
    if (fs.existsSync(LOCAL_BOOKINGS_PATH)) {
      const raw = fs.readFileSync(LOCAL_BOOKINGS_PATH, "utf8");
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        globalForLocalBookings.__localBookings = parsed;
        return parsed;
      }
    }
  } catch {
    // Fallback to in-memory store on read-only serverless environments
  }
  return globalForLocalBookings.__localBookings ?? [];
}

function writeLocalBookings(records: BookingRecord[]) {
  globalForLocalBookings.__localBookings = records;
  try {
    fs.writeFileSync(LOCAL_BOOKINGS_PATH, JSON.stringify(records, null, 2), "utf8");
  } catch {
    // Read-only filesystem (e.g. Vercel serverless): keep in memory safely
  }
}

export function generateBookingCode(): string {
  const now = new Date();
  const d = now.toISOString().slice(2, 10).replace(/-/g, "");
  const seq = Math.floor(100 + Math.random() * 900);
  return `INV-${d}-${seq}`;
}

export async function createBooking(
  input: Omit<BookingRecord, "id" | "bookingCode" | "status" | "createdAt"> & {
    bookingCode?: string;
    status?: BookingStatus;
  }
): Promise<BookingRecord> {
  const bookingCode = input.bookingCode || generateBookingCode();
  const status: BookingStatus = input.status || "Pending";
  const createdAt = new Date().toISOString();

  if (isDatabaseEnabled) {
    const row = await (prisma as any).booking.create({
      data: {
        bookingCode,
        customerName: input.customerName,
        customerPhone: input.customerPhone,
        deliveryLocation: input.deliveryLocation,
        mapsUrl: input.mapsUrl || null,
        vehicleId: input.vehicleId,
        vehicleName: input.vehicleName,
        startDate: input.startDate,
        pickupTime: input.pickupTime,
        endDate: input.endDate,
        returnTime: input.returnTime,
        durationDays: input.durationDays,
        dailyRate: input.dailyRate,
        totalPrice: input.totalPrice,
        notes: input.notes || null,
        serviceMode: input.serviceMode || "self_drive",
        status,
        paymentStatus: input.paymentStatus || "Pending",
        paidAmount: Number(input.paidAmount || 0),
        invoiceId: input.invoiceId || null,
        invoiceNumber: input.invoiceNumber || null,
      },
    });
    return {
      ...row,
      createdAt:
        row.createdAt instanceof Date ? row.createdAt.toISOString() : String(row.createdAt),
    };
  }

  const record: BookingRecord = {
    id: `bk-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    bookingCode,
    ...input,
    mapsUrl: input.mapsUrl || null,
    notes: input.notes || null,
    status,
    invoiceId: input.invoiceId || null,
    invoiceNumber: input.invoiceNumber || null,
    createdAt,
  };
  const list = readLocalBookings();
  list.unshift(record);
  writeLocalBookings(list);
  return record;
}

export async function listBookings(options?: {
  status?: string;
  search?: string;
}): Promise<BookingRecord[]> {
  let rows: BookingRecord[];

  if (isDatabaseEnabled) {
    const dbRows = await (prisma as any).booking.findMany({
      orderBy: { createdAt: "desc" },
    });
    rows = dbRows.map((r: any) => ({
      ...r,
      createdAt: r.createdAt instanceof Date ? r.createdAt.toISOString() : String(r.createdAt),
    }));
  } else {
    rows = readLocalBookings().sort((a, b) =>
      b.createdAt.localeCompare(a.createdAt)
    );
  }

  const statusFilter = (options?.status || "").trim();
  const q = (options?.search || "").trim().toLowerCase();

  return rows.filter((b) => {
    if (statusFilter && statusFilter !== "All" && b.status !== statusFilter) {
      return false;
    }
    if (!q) return true;
    return [
      b.bookingCode,
      b.customerName,
      b.customerPhone,
      b.deliveryLocation,
      b.vehicleName,
      b.invoiceNumber,
    ]
      .filter(Boolean)
      .some((val) => String(val).toLowerCase().includes(q));
  });
}

export async function getBookingById(id: string): Promise<BookingRecord | null> {
  if (isDatabaseEnabled) {
    const row = await (prisma as any).booking.findUnique({ where: { id } });
    if (!row) return null;
    return {
      ...row,
      createdAt: row.createdAt instanceof Date ? row.createdAt.toISOString() : String(row.createdAt),
    };
  }
  return readLocalBookings().find((b) => b.id === id) ?? null;
}

export async function updateBooking(
  id: string,
  patch: Partial<BookingRecord>
): Promise<BookingRecord | null> {
  if (isDatabaseEnabled) {
    const row = await (prisma as any).booking.update({
      where: { id },
      data: patch,
    });
    return {
      ...row,
      createdAt: row.createdAt instanceof Date ? row.createdAt.toISOString() : String(row.createdAt),
    };
  }

  const list = readLocalBookings();
  const idx = list.findIndex((b) => b.id === id);
  if (idx === -1) return null;
  list[idx] = { ...list[idx], ...patch };
  writeLocalBookings(list);
  return list[idx];
}

export async function deleteBooking(id: string): Promise<boolean> {
  if (isDatabaseEnabled) {
    await (prisma as any).booking.delete({ where: { id } });
    return true;
  }
  const list = readLocalBookings();
  const next = list.filter((b) => b.id !== id);
  if (next.length === list.length) return false;
  writeLocalBookings(next);
  return true;
}
