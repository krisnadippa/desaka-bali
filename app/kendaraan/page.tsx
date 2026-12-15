import { Suspense } from "react";
import { prisma } from "@/lib/prisma";
import KendaraanClient from "./page-client";
import type { Vehicle } from "@/lib/admin-data";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Car & Vehicle Rental | Desaka",
  description:
    "Rent reliable cars, minibuses, buses, and motorcycles across Bali, Yogyakarta, and Jakarta with Desaka.",
};

export default async function KendaraanPage() {
  const vehicles = await prisma.vehicle.findMany({
    where: { status: "Active" },
    orderBy: { createdAt: "desc" },
  });

  return (
    <Suspense fallback={<div className="min-h-screen bg-[#FAF9F6]" />}>
      <KendaraanClient initialVehicles={vehicles as Vehicle[]} />
    </Suspense>
  );
}
