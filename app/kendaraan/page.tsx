import { Suspense } from "react";
import { prisma } from "@/lib/prisma";
import { getBookedRangesByVehicle, getRangesForVehicle } from "@/lib/vehicle-schedule";
import type { BookedDateRange } from "@/lib/rental-availability";
import type { Vehicle } from "@/lib/admin-data";
import KendaraanClient from "./page-client";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Car & Vehicle Rental | Desaka",
  description:
    "Rent reliable cars, minibuses, buses, and motorcycles across Bali, Yogyakarta, and Jakarta with Desaka.",
};

export default async function KendaraanPage() {
  const [vehicles, bookedMap] = await Promise.all([
    prisma.vehicle.findMany({
      where: { status: "Active" },
      orderBy: { createdAt: "desc" },
    }),
    getBookedRangesByVehicle(),
  ]);

  const bookedRangesByVehicleId: Record<string, BookedDateRange[]> = {};
  for (const v of vehicles as Vehicle[]) {
    bookedRangesByVehicleId[v.id] = getRangesForVehicle(bookedMap, v.id, v.name);
  }

  return (
    <Suspense fallback={<div className="min-h-screen bg-[#FAF9F6]" />}>
      <KendaraanClient
        initialVehicles={vehicles as Vehicle[]}
        bookedRangesByVehicleId={bookedRangesByVehicleId}
      />
    </Suspense>
  );
}
