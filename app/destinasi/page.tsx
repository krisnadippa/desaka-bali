import { Suspense } from "react";
import { prisma } from "@/lib/prisma";
import { listDestinationCities } from "@/lib/destination-cities";
import DestinasiClient from "./page-client";
import type { TourPackage } from "@/lib/admin-data";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Destinations & Travel Packages | Desaka",
  description:
    "Explore curated travel packages and tours with Desaka Bali.",
};

export default async function DestinasiPage() {
  const [packages, cities] = await Promise.all([
    prisma.tourPackage.findMany({
      where: { status: "Active" },
      orderBy: { createdAt: "desc" },
    }),
    listDestinationCities({ activeOnly: true }),
  ]);

  const cityNames = cities.map((c) => c.name);

  return (
    <Suspense fallback={<div className="min-h-screen bg-[#FAF9F6]" />}>
      <DestinasiClient
        initialPackages={packages as TourPackage[]}
        cityNames={cityNames}
      />
    </Suspense>
  );
}
