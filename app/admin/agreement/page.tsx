import { prisma } from "@/lib/prisma";
import AgreementClient from "./AgreementClient";
import type { Vehicle } from "@/lib/admin-data";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Agreement | Desaka Admin",
  description: "Perjanjian Sewa & Invoice Rental Mobil Desaka",
};

export default async function AgreementPage() {
  const vehicles = (await prisma.vehicle.findMany({
    where: { status: "Active" },
  })) as Vehicle[];

  return <AgreementClient vehicles={vehicles} />;
}
