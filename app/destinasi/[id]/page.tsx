import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import type { TourPackage } from "@/lib/admin-data";
import DestinasiDetailClient from "./page-client";

export const dynamic = "force-dynamic";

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

  return <DestinasiDetailClient pkg={pkg} />;
}
