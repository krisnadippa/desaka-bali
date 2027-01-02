import { prisma } from "@/lib/prisma";
import { listBookings } from "@/lib/booking-storage";
import { listContracts } from "@/lib/rental-storage";
import type { BookedDateRange } from "@/lib/rental-availability";

/**
 * Returns active booked date ranges keyed by `vehicleId` (and also `name:<lowercase>` fallback)
 * combining:
 * 1. Active (not returned) rental contracts / Agreements
 * 2. Approved bookings not yet linked to a contract
 * 3. Non-cancelled vehicle invoices not yet linked to a contract
 */
export async function getBookedRangesByVehicle(): Promise<{
  byId: Record<string, BookedDateRange[]>;
  byName: Record<string, BookedDateRange[]>;
}> {
  const [{ list: contracts }, bookings, invoices] = await Promise.all([
    listContracts({ all: true }),
    listBookings({ status: "Approved" }),
    prisma.invoice.findMany({
      include: { items: true },
    }),
  ]);

  const byId: Record<string, BookedDateRange[]> = {};
  const byName: Record<string, BookedDateRange[]> = {};

  const pushRange = (vehicleId: string | undefined, vehicleName: string | undefined, range: BookedDateRange) => {
    if (vehicleId) {
      if (!byId[vehicleId]) byId[vehicleId] = [];
      byId[vehicleId].push(range);
    }
    const normName = (vehicleName || "").toLowerCase().trim();
    if (normName) {
      if (!byName[normName]) byName[normName] = [];
      byName[normName].push(range);
    }
  };

  const processedInvoiceIds = new Set<string>();
  const processedInvoiceNumbers = new Set<string>();
  const contractComboKeys = new Set<string>();

  for (const c of contracts) {
    if (c.data.invoiceId) processedInvoiceIds.add(c.data.invoiceId);
    if (c.data.invoiceNumber) processedInvoiceNumbers.add(c.data.invoiceNumber);

    if (c.data.returned || c.data.cancelled) continue;
    if (c.data.vehicleId === "__backup__") continue;
    if (!c.data.startDate || !c.data.endDate) continue;

    const normName = (c.data.vehicleName || "").toLowerCase().trim();
    contractComboKeys.add(`${normName}|${c.data.startDate}|${(c.data.renterName || "").toLowerCase().trim()}`);

    pushRange(c.data.vehicleId, c.data.vehicleName, {
      startDate: c.data.startDate,
      endDate: c.data.endDate,
      startTime: c.data.startTime,
      endTime: c.data.endTime,
    });
  }

  for (const b of bookings) {
    if (!b.startDate || !b.endDate) continue;
    if ((b.notes || "").toLowerCase().includes("unit cadangan")) continue;
    if (b.invoiceId && processedInvoiceIds.has(b.invoiceId)) continue;
    if (b.invoiceNumber && processedInvoiceNumbers.has(b.invoiceNumber)) continue;

    const normName = (b.vehicleName || "").toLowerCase().trim();
    const combo = `${normName}|${b.startDate}|${(b.customerName || "").toLowerCase().trim()}`;
    if (contractComboKeys.has(combo)) continue;

    pushRange(b.vehicleId, b.vehicleName, {
      startDate: b.startDate,
      endDate: b.endDate,
      startTime: b.pickupTime,
      endTime: b.returnTime,
    });
  }

  for (const inv of invoices as any[]) {
    if (String(inv.status || "").toLowerCase() === "cancelled") continue;
    if (processedInvoiceIds.has(inv.id) || processedInvoiceNumbers.has(inv.invoiceNumber)) {
      continue;
    }
    const items = Array.isArray(inv.items) ? inv.items : [];
    const vehicleItem = items.find(
      (it: any) => it.type === "Kendaraan" || it.itemType === "Kendaraan"
    );
    if (!vehicleItem) continue;
    if ((vehicleItem.description || "").toLowerCase().includes("unit cadangan")) continue;

    const rawDate =
      inv.invoiceDate instanceof Date
        ? inv.invoiceDate.toISOString().split("T")[0]
        : String(inv.invoiceDate || "").split("T")[0];
    if (!rawDate || !/^\d{4}-\d{2}-\d{2}$/.test(rawDate)) continue;

    const qty = Math.max(1, Number(vehicleItem.quantity || 1));
    const startObj = new Date(`${rawDate}T12:00:00.000Z`);
    if (Number.isNaN(startObj.getTime())) continue;
    const endObj = new Date(startObj);
    endObj.setUTCDate(endObj.getUTCDate() + qty);
    const endDate = endObj.toISOString().split("T")[0];

    pushRange(undefined, vehicleItem.name || vehicleItem.itemName || "", {
      startDate: rawDate,
      endDate,
    });
  }

  return { byId, byName };
}

export function getRangesForVehicle(
  map: { byId: Record<string, BookedDateRange[]>; byName: Record<string, BookedDateRange[]> },
  vehicleId: string,
  vehicleName: string
): BookedDateRange[] {
  const byIdList = vehicleId ? map.byId[vehicleId] ?? [] : [];
  const normName = (vehicleName || "").toLowerCase().trim();
  const byNameList = normName ? map.byName[normName] ?? [] : [];

  // Deduplicate identical ranges when matching by both id and name
  const seen = new Set<string>();
  const combined: BookedDateRange[] = [];
  for (const r of [...byIdList, ...byNameList]) {
    const key = `${r.startDate}|${r.endDate}|${r.startTime || ""}|${r.endTime || ""}`;
    if (!seen.has(key)) {
      seen.add(key);
      combined.push(r);
    }
  }
  return combined;
}
