import { getSchedulePageData } from "@/lib/schedule-data";
import ScheduleClient from "./ScheduleClient";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Jadwal Booking | Desaka Admin",
  description: "Kalender jadwal booking dan ketersediaan kendaraan Desaka.",
};

export type { ScheduleVehicle, ScheduleEntry } from "@/lib/schedule-data";

export default async function BookingSchedulePage() {
  const { vehicles, entries, todayDate } = await getSchedulePageData();
  return (
    <ScheduleClient
      initialVehicles={vehicles}
      initialEntries={entries}
      todayDate={todayDate}
      mode="booking"
    />
  );
}
