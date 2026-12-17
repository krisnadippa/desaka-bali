import { Suspense } from "react";
import { prisma } from "@/lib/prisma";
import { getVehicleModePrices, parseVehicleMeta } from "@/lib/vehicle-meta";
import { getBookedRangesByVehicle, getRangesForVehicle } from "@/lib/vehicle-schedule";
import InvoiceForm, { CatalogOption } from "./form-client";

export const dynamic = "force-dynamic";

function applyDiscount(price: number, discount?: number | null): number {
  const pct = Number(discount || 0);
  if (pct > 0 && pct <= 100) {
    return Math.round(price * (1 - pct / 100));
  }
  return price;
}

export default async function CreateInvoicePage({
  searchParams,
}: {
  searchParams: Promise<{ id?: string; duplicateId?: string }>;
}) {
  const { id, duplicateId } = await searchParams;
  const editId = id || null;
  const dupId = duplicateId || null;

  const [packages, accommodations, vehicles, bookedMap] = await Promise.all([
    prisma.tourPackage.findMany({ orderBy: { createdAt: "desc" } }),
    prisma.accommodation.findMany({ orderBy: { createdAt: "desc" } }),
    prisma.vehicle.findMany({ orderBy: { createdAt: "desc" } }),
    getBookedRangesByVehicle(),
  ]);

  const packageOptions: CatalogOption[] = packages
    .filter((p: any) => p.status !== "Inactive")
    .map((p: any) => ({
      id: p.id,
      name: p.name,
      description: [p.location, p.duration].filter(Boolean).join(" • ") || p.description || "",
      price: applyDiscount(Number(p.price || 0), p.discount),
    }));

  const accommodationOptions: CatalogOption[] = accommodations
    .filter((a: any) => a.status !== "Inactive")
    .map((a: any) => ({
      id: a.id,
      name: a.name,
      description: [a.type, a.location].filter(Boolean).join(" • ") || a.description || "",
      price: applyDiscount(Number(a.pricePerNight || 0), a.discount),
    }));

  const vehicleOptions: CatalogOption[] = vehicles
    .filter((v: any) => v.status !== "Inactive")
    .map((v: any) => {
      const meta = parseVehicleMeta(v.priceSettings);
      const modePrices = getVehicleModePrices(v);
      return {
        id: v.id,
        name: v.name,
        description:
          [
            v.type,
            v.capacity ? `${v.capacity} seats` : "",
            v.driverIncluded ? "With Driver" : "Self Drive",
          ]
            .filter(Boolean)
            .join(" • ") ||
          v.description ||
          "",
        price: applyDiscount(Number(v.pricePerDay || 0), v.discount),
        selfDrivePrice: modePrices.selfDrivePrice,
        withDriverPrice: modePrices.withDriverPrice,
        plateNumbers: meta.plateNumbers,
        monthlyPrice: meta.monthlyPrice,
        totalUnits: Math.max(1, Number(v.totalUnits || 1)),
        bookedRanges: getRangesForVehicle(bookedMap, v.id, v.name),
      };
    });

  return (
    <Suspense fallback={<div className="p-8 text-center text-slate-500 italic">Memuat formulir invoice...</div>}>
      <InvoiceForm
        editId={editId}
        duplicateId={dupId}
        packageOptions={packageOptions}
        accommodationOptions={accommodationOptions}
        vehicleOptions={vehicleOptions}
      />
    </Suspense>
  );
}
