import { redirect } from "next/navigation";
import { getCurrentAdmin, isSuperAdminRole } from "@/lib/auth-helper";
import { getDefaultAdminPath } from "@/lib/roles";
import { listDestinationCities } from "@/lib/destination-cities";
import DestinationCitiesClient from "./DestinationCitiesClient";

export const dynamic = "force-dynamic";

export default async function DestinationSettingsPage() {
  const user = await getCurrentAdmin();
  if (!user) redirect("/login");
  if (!isSuperAdminRole((user as any).role)) {
    redirect(getDefaultAdminPath((user as any).role));
  }

  const cities = await listDestinationCities();
  return <DestinationCitiesClient initialCities={cities} />;
}
