import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { listContracts } from "@/lib/rental-storage";
import type { Vehicle } from "@/lib/admin-data";
import type { BookedDateRange } from "@/components/VehicleAvailabilityCalendar";
import KendaraanDetailClient from "./page-client";

export const dynamic = "force-dynamic";

export default async function KendaraanDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ start?: string; end?: string }>;
}) {
  const { id } = await params;
  const { start, end } = await searchParams;

  const vehicle = (await prisma.vehicle.findUnique({
    where: { id },
  })) as Vehicle | null;

  if (!vehicle || vehicle.status === "Inactive") {
    notFound();
  }

  const [{ list: contracts }, invoices] = await Promise.all([
    listContracts({ all: true }),
    prisma.invoice.findMany({
      include: { items: true },
    }),
  ]);
  const vehicleNameLower = vehicle.name.toLowerCase().trim();

  const processedInvoiceIds = new Set(
    contracts.map((c) => c.data.invoiceId).filter(Boolean)
  );
  const processedInvoiceNumbers = new Set(
    contracts.map((c) => c.data.invoiceNumber).filter(Boolean)
  );

  const agreementRanges: BookedDateRange[] = contracts
    .filter((c) => {
      const matchId = c.data.vehicleId && c.data.vehicleId === vehicle.id;
      const matchName =
        (c.data.vehicleName || "").toLowerCase().trim() === vehicleNameLower;
      return (matchId || matchName) && c.data.startDate && c.data.endDate;
    })
    .map((c) => ({
      startDate: c.data.startDate,
      endDate: c.data.endDate,
    }));

  const pendingInvoiceRanges: BookedDateRange[] = [];
  for (const inv of invoices as any[]) {
    if (String(inv.status || "").toLowerCase() === "cancelled") continue;
    if (processedInvoiceIds.has(inv.id) || processedInvoiceNumbers.has(inv.invoiceNumber)) {
      continue;
    }
    const items = Array.isArray(inv.items) ? inv.items : [];
    const matchingVehicleItem = items.find(
      (it: any) =>
        (it.type === "Kendaraan" || it.itemType === "Kendaraan") &&
        String(it.name || it.itemName || "").toLowerCase().trim() === vehicleNameLower
    );
    if (!matchingVehicleItem) continue;

    const rawDate =
      inv.invoiceDate instanceof Date
        ? inv.invoiceDate.toISOString().split("T")[0]
        : String(inv.invoiceDate || "").split("T")[0];
    if (!rawDate || !/^\d{4}-\d{2}-\d{2}$/.test(rawDate)) continue;

    const qty = Math.max(1, Number(matchingVehicleItem.quantity || 1));
    const startObj = new Date(`${rawDate}T00:00:00`);
    if (Number.isNaN(startObj.getTime())) continue;
    const endObj = new Date(startObj);
    endObj.setDate(endObj.getDate() + Math.max(0, qty - 1));
    const endDate = endObj.toISOString().split("T")[0];

    pendingInvoiceRanges.push({
      startDate: rawDate,
      endDate,
    });
  }

  const bookedRanges: BookedDateRange[] = [
    ...agreementRanges,
    ...pendingInvoiceRanges,
  ];

  return (
    <KendaraanDetailClient
      vehicle={vehicle}
      bookedRanges={bookedRanges}
      initialStartDate={start || ""}
      initialEndDate={end || ""}
    />
  );
}
