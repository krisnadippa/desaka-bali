import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getBookedRangesByVehicle, getRangesForVehicle } from "@/lib/vehicle-schedule";
import type { Vehicle } from "@/lib/admin-data";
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

  const bookedMap = await getBookedRangesByVehicle();
  const bookedRanges = getRangesForVehicle(bookedMap, vehicle.id, vehicle.name);

  const candidateVehicles = (await prisma.vehicle.findMany({
    where: {
      status: "Active",
      id: { not: vehicle.id },
    },
    orderBy: { createdAt: "desc" },
    take: 12,
  })) as Vehicle[];

  const relatedVehicles = candidateVehicles
    .sort((a, b) => {
      const aSameType = a.type === vehicle.type ? 0 : 1;
      const bSameType = b.type === vehicle.type ? 0 : 1;
      return aSameType - bSameType;
    })
    .slice(0, 4);

  return (
    <KendaraanDetailClient
      vehicle={vehicle}
      bookedRanges={bookedRanges}
      initialStartDate={start || ""}
      initialEndDate={end || ""}
      relatedVehicles={relatedVehicles}
    />
  );
}
