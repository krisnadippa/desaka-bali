import { prisma } from "@/lib/prisma";
import { listDestinationCities } from "@/lib/destination-cities";
import PackagesClient from "./page-client";

export const dynamic = "force-dynamic";

export default async function PackagesAdminPage() {
  const [packages, cities] = await Promise.all([
    prisma.tourPackage.findMany({
      orderBy: { createdAt: "desc" },
    }),
    listDestinationCities({ activeOnly: true }),
  ]);
  const cityNames = cities.map((c) => c.name);
  return <PackagesClient initialData={packages} cityNames={cityNames} />;
}
