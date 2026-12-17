import { listBookings } from "@/lib/booking-storage";
import { enrichBookingsWithInvoices } from "@/lib/booking-sync";
import BookingsClient from "./BookingsClient";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Booking Masuk | Desaka Admin",
  description: "Kelola pesanan booking kendaraan dari customer Desaka.",
};

export default async function AdminBookingsPage() {
  const rawBookings = await listBookings({ status: "All" });
  const bookings = await enrichBookingsWithInvoices(rawBookings);
  return <BookingsClient initialBookings={bookings} />;
}
