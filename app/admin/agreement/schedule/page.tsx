import { getSchedulePageData } from "@/lib/schedule-data";
import ScheduleClient from "@/app/admin/bookings/schedule/ScheduleClient";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Jadwal Agreement | Desaka Admin",
  description: "Kalender jadwal penyewaan dan pengembalian kendaraan Desaka.",
};

export default async function AgreementSchedulePage() {
  const { vehicles, entries, todayDate } = await getSchedulePageData();
  return (
    <ScheduleClient
      initialVehicles={vehicles}
      initialEntries={entries}
      todayDate={todayDate}
      mode="agreement"
    />
  );
}
