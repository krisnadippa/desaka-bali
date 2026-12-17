import prisma from "@/lib/prisma";
import type { BookingPaymentStatus, BookingRecord } from "@/lib/booking-storage";

export function deriveInvoicePaymentSummary(inv: {
  status?: string | null;
  paymentType?: string | null;
  dpAmount?: number | null;
  paidFull?: boolean | null;
  paidRemainingAmount?: number | null;
  grandTotal?: number | null;
}): {
  isCancelled: boolean;
  paymentStatus: BookingPaymentStatus;
  paidAmount: number;
} {
  const statusLower = String(inv.status || "").toLowerCase();
  const isCancelled = statusLower === "cancelled" || statusLower === "dibatalkan";
  const dpTotal = Number(inv.dpAmount || 0) + Number(inv.paidRemainingAmount || 0);

  if (isCancelled) {
    return {
      isCancelled: true,
      paymentStatus: "Cancelled",
      paidAmount: dpTotal,
    };
  }

  const isPaid = Boolean(inv.paidFull) || statusLower === "paid" || statusLower === "lunas";
  if (isPaid) {
    return {
      isCancelled: false,
      paymentStatus: "Paid",
      paidAmount: Number(inv.grandTotal || 0),
    };
  }

  const isDp =
    String(inv.paymentType || "").toUpperCase() === "DP" ||
    statusLower === "dp" ||
    dpTotal > 0;
  if (isDp) {
    return {
      isCancelled: false,
      paymentStatus: "DP",
      paidAmount: dpTotal,
    };
  }

  return {
    isCancelled: false,
    paymentStatus: "Pending",
    paidAmount: 0,
  };
}

export async function enrichBookingsWithInvoices(
  bookings: BookingRecord[]
): Promise<BookingRecord[]> {
  if (!bookings.length) return bookings;
  const invoices = await prisma.invoice.findMany({
    select: {
      id: true,
      invoiceNumber: true,
      status: true,
      paymentType: true,
      dpAmount: true,
      paidFull: true,
      paidRemainingAmount: true,
      grandTotal: true,
    },
  });

  const byId = new Map<string, any>();
  const byNumber = new Map<string, any>();
  for (const inv of invoices) {
    if (inv.id) byId.set(inv.id, inv);
    if (inv.invoiceNumber) byNumber.set(inv.invoiceNumber, inv);
  }

  return bookings.map((b) => {
    const inv =
      (b.invoiceId ? byId.get(b.invoiceId) : null) ||
      (b.invoiceNumber ? byNumber.get(b.invoiceNumber) : null) ||
      byNumber.get(b.bookingCode);
    if (!inv) return b;

    const summary = deriveInvoicePaymentSummary(inv);
    return {
      ...b,
      status: summary.isCancelled ? "Cancelled" : b.status,
      paymentStatus: summary.paymentStatus,
      paidAmount: summary.paidAmount,
    };
  });
}
