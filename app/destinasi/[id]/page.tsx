import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import type { TourPackage } from "@/lib/admin-data";
import DestinasiDetailClient from "./page-client";

export const revalidate = 300;

export default async function DestinasiDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const pkg = (await prisma.tourPackage.findUnique({
    where: { id },
  })) as TourPackage | null;

  if (!pkg || pkg.status === "Inactive") {
    notFound();
  }

  const candidatePackages = (await prisma.tourPackage.findMany({
    where: {
      status: "Active",
      id: { not: pkg.id },
    },
    orderBy: { createdAt: "desc" },
    take: 12,
  })) as TourPackage[];

  const relatedPackages = candidatePackages
    .sort((a, b) => {
      const aSameLoc = a.location === pkg.location ? 0 : 1;
      const bSameLoc = b.location === pkg.location ? 0 : 1;
      return aSameLoc - bSameLoc;
    })
    .slice(0, 4);

  return <DestinasiDetailClient pkg={pkg} relatedPackages={relatedPackages} />;
}
