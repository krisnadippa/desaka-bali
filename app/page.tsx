import { prisma } from "@/lib/prisma";
import PageClient from "./page-client";
import { TourPackage, Accommodation, Vehicle, Wifi, Mice, Bundle } from "@/lib/admin-data";

export const revalidate = 3600;

export default async function Page() {
  const [accommodations, vehicles, bundles, packages, wifis, mice] = await Promise.all([
    prisma.accommodation.findMany({
      where: { status: "Active" },
      take: 3,
    }),
    prisma.vehicle.findMany({
      where: { status: "Active" },
      take: 3,
    }),
    prisma.bundle.findMany({
      where: { status: "Active" },
      take: 1,
    }),
    prisma.tourPackage.findMany({
      where: { status: "Active" },
    }),
    prisma.wifi.findMany({
      where: { status: "Active" },
    }),
    prisma.mice.findMany({
      where: { status: "Active" },
    }),
  ]);

  return (
    <PageClient 
      accommodations={accommodations as Accommodation[]} 
      vehicles={vehicles as Vehicle[]} 
      bundles={bundles as Bundle[]}
      packages={packages as TourPackage[]}
      wifis={wifis as Wifi[]}
      mice={mice as Mice[]}
    />
  );
}

