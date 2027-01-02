import prisma from "@/lib/prisma";
import { listBookings } from "@/lib/booking-storage";
import { listContracts } from "@/lib/rental-storage";
import {
  extractDriverModeFromDescription,
  extractPlateFromDescription,
  parseVehicleMeta,
} from "@/lib/vehicle-meta";

export interface ScheduleVehicle {
  id: string;
  name: string;
  category: string;
  stock: number;
  plateNumbers: string[];
}

export interface ScheduleEntry {
  id: string;
  source: "contract" | "booking";
  contractId?: string;
  bookingId?: string;
  invoiceNumber?: string;
  vehicleId: string;
  vehicleName: string;
  policeNumber?: string;
  customerName: string;
  customerPhone: string;
  deliveryLocation?: string;
  mapsUrl?: string;
  startDate: string;
  startTime: string;
  endDate: string;
  endTime: string;
  dailyRate?: number;
  serviceMode?: "self_drive" | "with_driver";
  status:
    | "pending"
    | "to_deliver"
    | "to_pickup"
    | "with_driver"
    | "active"
    | "overdue"
    | "returned";
}

function getNowBaliDateTime(): { date: string; time: string } {
  const now = new Date();
  const date = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Makassar",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
  const time = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Makassar",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(now);
  return { date, time };
}

function isPastSchedule(
  endDate: string,
  endTime: string,
  now: { date: string; time: string }
): boolean {
  if (!endDate) return false;
  if (endDate < now.date) return true;
  if (endDate > now.date) return false;
  const normalizedEndTime = (endTime || "23:59").slice(0, 5);
  return normalizedEndTime < now.time;
}

export async function getSchedulePageData(): Promise<{
  vehicles: ScheduleVehicle[];
  entries: ScheduleEntry[];
  todayDate: string;
}> {
  const [vehiclesRaw, bookings, contractsRes, invoicesRaw] = await Promise.all([
    prisma.vehicle.findMany({ orderBy: { name: "asc" } }),
    listBookings({ status: "All" }),
    listContracts({ all: true }),
    prisma.invoice.findMany({
      select: { id: true, invoiceNumber: true, items: true },
    }),
  ]);

  const plateByInvoiceMap: Record<string, string> = {};
  const driverModeByInvoiceMap: Record<string, "self_drive" | "with_driver"> = {};
  for (const inv of invoicesRaw as any[]) {
    const vehItem = (inv.items || []).find(
      (it: any) => it.type === "Kendaraan" || it.itemType === "Kendaraan"
    );
    const p = vehItem ? extractPlateFromDescription(vehItem.description) : "";
    if (p) {
      if (inv.id) plateByInvoiceMap[inv.id] = p;
      if (inv.invoiceNumber) plateByInvoiceMap[inv.invoiceNumber] = p;
    }
    if (vehItem) {
      const m = extractDriverModeFromDescription(vehItem.description);
      if (inv.id) driverModeByInvoiceMap[inv.id] = m;
      if (inv.invoiceNumber) driverModeByInvoiceMap[inv.invoiceNumber] = m;
    }
  }
  const driverModeByBookingInvMap: Record<string, "self_drive" | "with_driver"> = {};
  for (const b of bookings) {
    const m = b.serviceMode === "with_driver" ? "with_driver" : "self_drive";
    if (b.invoiceId) driverModeByBookingInvMap[b.invoiceId] = m;
    if (b.invoiceNumber) driverModeByBookingInvMap[b.invoiceNumber] = m;
    if (b.bookingCode) driverModeByBookingInvMap[b.bookingCode] = m;
  }

  const now = getNowBaliDateTime();

  const vehicles: ScheduleVehicle[] = vehiclesRaw.map((v: any) => {
    const meta = parseVehicleMeta(v.priceSettings);
    return {
      id: String(v.id),
      name: String(v.name),
      category: String(v.type || v.category || "Kendaraan"),
      stock: typeof v.totalUnits === "number" && v.totalUnits > 0 ? v.totalUnits : 1,
      plateNumbers: meta.plateNumbers,
    };
  });

  const vehicleIdByName = new Map<string, string>();
  for (const v of vehicles) {
    vehicleIdByName.set(v.name.trim().toLowerCase(), v.id);
  }
  const resolveVehicleId = (
    rawId: string | undefined | null,
    rawName: string | undefined | null
  ): string => {
    if (rawId === "__backup__") return "__backup__";
    const byName = rawName ? vehicleIdByName.get(rawName.trim().toLowerCase()) : undefined;
    if (byName) return byName;
    return rawId || "";
  };

  const entries: ScheduleEntry[] = [];
  const seenKeys = new Set<string>();

  for (const c of contractsRes.list) {
    const d = c.data;
    if (d.cancelled) continue;
    if (!d.startDate || !d.endDate) continue;
    const returned = Boolean(d.returned);
    const overdue = !returned && isPastSchedule(d.endDate, d.endTime || "23:59", now);
    const delivered = Boolean(d.signatureRenter && String(d.signatureRenter).trim());
    const contractMode: "self_drive" | "with_driver" =
      (d.invoiceId && driverModeByInvoiceMap[d.invoiceId]) ||
      (d.invoiceNumber && driverModeByInvoiceMap[d.invoiceNumber]) ||
      (d.invoiceId && driverModeByBookingInvMap[d.invoiceId]) ||
      (d.invoiceNumber && driverModeByBookingInvMap[d.invoiceNumber]) ||
      "self_drive";
    const status: ScheduleEntry["status"] = returned
      ? "returned"
      : overdue
        ? "overdue"
        : d.endDate === now.date &&
            (delivered || d.startDate < now.date || contractMode === "with_driver")
          ? "to_pickup"
          : contractMode === "with_driver"
            ? "with_driver"
            : delivered
              ? "active"
              : "to_deliver";

    if (d.invoiceNumber) {
      seenKeys.add(`inv:${d.invoiceNumber.toLowerCase()}`);
    }
    seenKeys.add(
      `combo:${(d.vehicleName || "").toLowerCase()}|${d.startDate}|${(d.renterName || "").toLowerCase()}`
    );

    entries.push({
      id: `contract-${c.id}`,
      source: "contract",
      contractId: c.id,
      invoiceNumber: d.invoiceNumber,
      vehicleId: resolveVehicleId(d.vehicleId, d.vehicleName),
      vehicleName: d.vehicleName || "Kendaraan",
      policeNumber: d.policeNumber || "",
      customerName: d.renterName || "Customer",
      customerPhone: d.phone || "",
      deliveryLocation: d.address || "",
      mapsUrl: d.mapsUrl || "",
      startDate: d.startDate,
      startTime: d.startTime || "09:00",
      endDate: d.endDate,
      endTime: d.endTime || "09:00",
      dailyRate: Number(d.dailyRate || 0),
      serviceMode: contractMode,
      status,
    });
  }

  for (const b of bookings) {
    if (b.status === "Rejected" || b.status === "Cancelled") continue;
    if (!b.startDate || !b.endDate) continue;

    const invKey = b.invoiceNumber ? `inv:${b.invoiceNumber.toLowerCase()}` : "";
    const comboKey = `combo:${(b.vehicleName || "").toLowerCase()}|${b.startDate}|${(b.customerName || "").toLowerCase()}`;

    if ((invKey && seenKeys.has(invKey)) || seenKeys.has(comboKey)) {
      continue;
    }

    const bMode: "self_drive" | "with_driver" =
      b.serviceMode === "with_driver" ? "with_driver" : "self_drive";
    const status: ScheduleEntry["status"] =
      b.status === "Pending"
        ? "pending"
        : isPastSchedule(b.endDate, b.returnTime || "23:59", now)
          ? "overdue"
          : b.endDate === now.date && (b.startDate < now.date || bMode === "with_driver")
            ? "to_pickup"
            : bMode === "with_driver"
              ? "with_driver"
              : "to_deliver";

    const noteBackupMatch = (b.notes || "").match(
      /(?:Unit Cadangan|Plat Kendaraan Lain):\s*([^•\n]+)/i
    );
    const resolvedPlate =
      extractPlateFromDescription(b.notes) ||
      (noteBackupMatch ? noteBackupMatch[1].trim() : "") ||
      (b.invoiceId ? plateByInvoiceMap[b.invoiceId] : "") ||
      (b.invoiceNumber ? plateByInvoiceMap[b.invoiceNumber] : "") ||
      "";

    entries.push({
      id: `booking-${b.id}`,
      source: "booking",
      bookingId: b.id,
      invoiceNumber: b.invoiceNumber || b.bookingCode,
      vehicleId: resolveVehicleId(b.vehicleId, b.vehicleName),
      vehicleName: b.vehicleName || "Kendaraan",
      policeNumber: resolvedPlate.toUpperCase(),
      customerName: b.customerName || "Customer",
      customerPhone: b.customerPhone || "",
      deliveryLocation: b.deliveryLocation || "",
      mapsUrl: b.mapsUrl || "",
      startDate: b.startDate,
      startTime: b.pickupTime || "09:00",
      endDate: b.endDate,
      endTime: b.returnTime || "09:00",
      dailyRate: Number(b.dailyRate || 0),
      serviceMode: bMode,
      status,
    });
  }

  return { vehicles, entries, todayDate: now.date };
}
