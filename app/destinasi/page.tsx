import { Suspense } from "react";
import { prisma } from "@/lib/prisma";
import DestinasiClient from "./page-client";
import type { TourPackage } from "@/lib/admin-data";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Destinations & Travel Packages | Desaka",
  description:
    "Explore curated travel packages across Bali, Labuan Bajo, Yogyakarta, Jakarta, and international destinations with Desaka.",
};

export default async function DestinasiPage() {
  const packages = await prisma.tourPackage.findMany({
    where: { status: "Active" },
    orderBy: { createdAt: "desc" },
  });

  return (
    <Suspense fallback={<div className="min-h-screen bg-[#FAF9F6]" />}>
      <DestinasiClient initialPackages={packages as TourPackage[]} />
    </Suspense>
  );
}
