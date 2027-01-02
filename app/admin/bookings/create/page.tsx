import { Suspense } from "react";
import { prisma } from "@/lib/prisma";
import { getBookingById } from "@/lib/booking-storage";
import { getBookedRangesByVehicle, getRangesForVehicle } from "@/lib/vehicle-schedule";
import { getVehicleModePrices, parseVehicleMeta } from "@/lib/vehicle-meta";
import type { BookedDateRange } from "@/lib/rental-availability";
import CreateBookingClient from "./CreateBookingClient";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Create Booking | Desaka Admin",
  description: "Buat atau ubah data booking kendaraan Desaka.",
};

export interface BookingVehicleOption {
  id: string;
  name: string;
  type: string;
  pricePerDay: number;
  selfDrivePrice: number;
  withDriverPrice: number;
  totalUnits: number;
  plateNumbers: string[];
  bookedRanges: BookedDateRange[];
}

function applyDiscount(price: number, discount?: number | null): number {
  const pct = Number(discount || 0);
  if (pct > 0 && pct <= 100) {
    return Math.round(price * (1 - pct / 100));
  }
  return price;
}

export default async function CreateBookingPage({
  searchParams,
}: {
  searchParams: Promise<{ id?: string }>;
}) {
  const { id } = await searchParams;

  const [vehiclesRaw, bookedMap, existingBooking] = await Promise.all([
    prisma.vehicle.findMany({
      where: { status: "Active" },
      orderBy: { name: "asc" },
    }),
    getBookedRangesByVehicle(),
    id ? getBookingById(id) : Promise.resolve(null),
  ]);

  const vehicles: BookingVehicleOption[] = vehiclesRaw.map((v: any) => {
    const modePrices = getVehicleModePrices(v);
    return {
      id: String(v.id),
      name: String(v.name),
      type: String(v.type || "Car"),
      pricePerDay: applyDiscount(Number(v.pricePerDay || 0), v.discount),
      selfDrivePrice: modePrices.selfDrivePrice,
      withDriverPrice: modePrices.withDriverPrice,
      totalUnits: Math.max(1, Number(v.totalUnits || 1)),
      plateNumbers: parseVehicleMeta(v.priceSettings).plateNumbers,
      bookedRanges: getRangesForVehicle(bookedMap, v.id, v.name),
    };
  });

  return (
    <Suspense fallback={<div className="p-6 text-sm text-slate-500">Memuat form booking...</div>}>
      <CreateBookingClient vehicles={vehicles} initialBooking={existingBooking} />
    </Suspense>
  );
}
