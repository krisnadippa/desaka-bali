import prisma from "@/lib/prisma";
import { listBookings } from "@/lib/booking-storage";
import { listContracts } from "@/lib/rental-storage";
import { parseVehicleMeta } from "@/lib/vehicle-meta";
import ScheduleClient from "./ScheduleClient";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Jadwal Booking | Desaka Admin",
  description: "Kalender jadwal booking dan ketersediaan kendaraan Desaka.",
};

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
  status: "pending" | "active" | "overdue" | "returned";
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

function isPastSchedule(endDate: string, endTime: string, now: { date: string; time: string }): boolean {
  if (!endDate) return false;
  if (endDate < now.date) return true;
  if (endDate > now.date) return false;
  const normalizedEndTime = (endTime || "23:59").slice(0, 5);
  return normalizedEndTime < now.time;
}

export default async function BookingSchedulePage() {
  const [vehiclesRaw, bookings, contractsRes] = await Promise.all([
    prisma.vehicle.findMany({ orderBy: { name: "asc" } }),
    listBookings({ status: "All" }),
    listContracts({ all: true }),
  ]);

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

  const entries: ScheduleEntry[] = [];
  const seenKeys = new Set<string>();

  for (const c of contractsRes.list) {
    const d = c.data;
    if (d.cancelled) continue;
    if (!d.startDate || !d.endDate) continue;
    const returned = Boolean(d.returned);
    const overdue = !returned && isPastSchedule(d.endDate, d.endTime || "23:59", now);
    const status: ScheduleEntry["status"] = returned
      ? "returned"
      : overdue
        ? "overdue"
        : "active";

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
      vehicleId: d.vehicleId || "",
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

    const status: ScheduleEntry["status"] =
      b.status === "Pending"
        ? "pending"
        : isPastSchedule(b.endDate, b.returnTime || "23:59", now)
          ? "overdue"
          : "active";

    entries.push({
      id: `booking-${b.id}`,
      source: "booking",
      bookingId: b.id,
      invoiceNumber: b.invoiceNumber || b.bookingCode,
      vehicleId: b.vehicleId || "",
      vehicleName: b.vehicleName || "Kendaraan",
      customerName: b.customerName || "Customer",
      customerPhone: b.customerPhone || "",
      deliveryLocation: b.deliveryLocation || "",
      mapsUrl: b.mapsUrl || "",
      startDate: b.startDate,
      startTime: b.pickupTime || "09:00",
      endDate: b.endDate,
      endTime: b.returnTime || "09:00",
      status,
    });
  }

  return (
    <ScheduleClient
      initialVehicles={vehicles}
      initialEntries={entries}
      todayDate={now.date}
    />
  );
}
