import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { auth } from "@/auth";
import prisma, { isDatabaseEnabled } from "@/lib/prisma";
import { listBookings } from "@/lib/booking-storage";
import { calculateRentalFinancials } from "@/lib/rental-agreement";
import { getContractById, listContracts, updateContract } from "@/lib/rental-storage";
import { logActivity } from "@/lib/activity-log";

async function isAdminSession(): Promise<boolean> {
  if (!isDatabaseEnabled) return true;
  try {
    const session = await auth();
    return Boolean(session?.user);
  } catch {
    return false;
  }
}

function getNowBaliDateTime(): { date: string; time: string } {
  const now = new Date();
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Makassar",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(now);

  const get = (type: string) => parts.find((p) => p.type === type)?.value || "00";
  const date = `${get("year")}-${get("month")}-${get("day")}`;
  const time = `${get("hour")}:${get("minute")}`;
  return { date, time };
}

export async function GET() {
  try {
    const isAdmin = await isAdminSession();
    if (!isAdmin) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const [pendingBookings, contractsRes] = await Promise.all([
      listBookings({ status: "Pending" }),
      listContracts({ all: true }),
    ]);

    const nowBali = getNowBaliDateTime();

    const overdueReturns = contractsRes.list
      .filter((c) => {
        if (c.data.returned || c.data.cancelled) return false;
        const endDate = c.data.endDate || "";
        const endTime = c.data.endTime || "23:59";
        if (!endDate || !/^\d{4}-\d{2}-\d{2}$/.test(endDate)) return false;
        if (endDate < nowBali.date) return true;
        if (endDate === nowBali.date && endTime < nowBali.time) return true;
        return false;
      })
      .map((c) => ({
        id: c.id,
        invoiceNumber: c.data.invoiceNumber || c.id,
        renterName: c.data.renterName || "-",
        vehicleName: c.data.vehicleName || "-",
        endDate: c.data.endDate,
        endTime: c.data.endTime || "09:00",
        dailyRate: Number(c.data.dailyRate || 0),
        phone: c.data.phone || "",
      }));

    const pendingItems = pendingBookings.map((b) => ({
      id: b.id,
      bookingCode: b.bookingCode,
      customerName: b.customerName,
      vehicleName: b.vehicleName,
      startDate: b.startDate,
      pickupTime: b.pickupTime,
    }));

    return NextResponse.json({
      totalCount: pendingItems.length + overdueReturns.length,
      pendingBookings: pendingItems,
      overdueReturns,
    });
  } catch (error) {
    console.error("GET /api/admin/notifications error:", error);
    return NextResponse.json(
      { error: "Gagal memuat notifikasi" },
      { status: 500 }
    );
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const isAdmin = await isAdminSession();
    if (!isAdmin) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const contractId = searchParams.get("contractId");
    if (!contractId) {
      return NextResponse.json({ error: "contractId diperlukan" }, { status: 400 });
    }

    const existing = await getContractById(contractId);
    if (!existing) {
      return NextResponse.json({ error: "Kontrak tidak ditemukan" }, { status: 404 });
    }

    let nextReturned = true;
    let lateFee = 0;
    let lateNote = "";
    try {
      const body = await request.json();
      if (typeof body?.returned === "boolean") {
        nextReturned = body.returned;
      }
      if (Number(body?.lateFee) > 0) {
        lateFee = Math.round(Number(body.lateFee));
      }
      if (body?.lateNote) {
        lateNote = String(body.lateNote).trim();
      }
    } catch {
      // empty body defaults to returned: true
    }

    const d = existing.data;
    const nextLateFee =
      nextReturned && lateFee > 0
        ? (Number(d.lateFee) || 0) + lateFee
        : Number(d.lateFee) || 0;
    const nextLateNote =
      nextReturned && lateFee > 0
        ? lateNote || d.lateNote || "Overtime"
        : d.lateNote || "";

    const financials = calculateRentalFinancials({
      startDate: d.startDate,
      startTime: d.startTime,
      endDate: d.endDate,
      endTime: d.endTime,
      dailyRate: Number(d.dailyRate) || 0,
      additionalCharge: Number(d.additionalCharge) || 0,
      lateFee: nextLateFee,
      discount: Number(d.discount) || 0,
      deposit: Number(d.deposit) || 0,
      amountPaidNow: Number(d.amountPaidNow) || 0,
    });

    await updateContract(contractId, {
      ...d,
      returned: nextReturned,
      lateFee: nextLateFee,
      lateNote: nextLateNote,
      ...financials,
    });

    // Sync late fee into linked Invoice if lateFee > 0
    if (nextReturned && lateFee > 0) {
      const allInvoices: any[] = await prisma.invoice.findMany({
        include: { items: true },
      });
      const linkedInv = allInvoices.find(
        (inv) =>
          (d.invoiceId && inv.id === d.invoiceId) ||
          (d.invoiceNumber && inv.invoiceNumber === d.invoiceNumber)
      );

      if (linkedInv) {
        const oldGrandTotal = Number(linkedInv.grandTotal || 0);
        const oldSubtotal = Number(linkedInv.subtotal || 0);
        const totalExpense = Number(linkedInv.totalExpense || 0);
        const newSubtotal = oldSubtotal + lateFee;
        const newGrandTotal = oldGrandTotal + lateFee;
        const statusLower = String(linkedInv.status || "").toLowerCase();
        const wasPaid =
          Boolean(linkedInv.paidFull) || statusLower === "paid" || statusLower === "lunas";
        const alreadyPaid = wasPaid
          ? oldGrandTotal
          : Number(linkedInv.dpAmount || 0) + Number(linkedInv.paidRemainingAmount || 0);
        const newRemaining = Math.max(0, newGrandTotal - alreadyPaid);
        const newStatus =
          newRemaining === 0
            ? "Paid"
            : alreadyPaid > 0
              ? "DP"
              : linkedInv.status || "Pending";

        const lateItem = {
          id: `late-${Date.now()}`,
          type: "Denda",
          name: "Biaya Keterlambatan (Overtime)",
          description: lateNote || "Denda keterlambatan pengembalian unit",
          quantity: 1,
          price: lateFee,
          subtotal: lateFee,
        };

        if (isDatabaseEnabled) {
          await prisma.invoiceItem.create({
            data: {
              invoiceId: linkedInv.id,
              type: lateItem.type,
              name: lateItem.name,
              description: lateItem.description,
              quantity: lateItem.quantity,
              price: lateItem.price,
              subtotal: lateItem.subtotal,
            },
          });
          await prisma.invoice.update({
            where: { id: linkedInv.id },
            data: {
              subtotal: newSubtotal,
              grandTotal: newGrandTotal,
              netProfit: newGrandTotal - totalExpense,
              dpAmount: alreadyPaid,
              paymentType: alreadyPaid > 0 && newRemaining > 0 ? "DP" : linkedInv.paymentType,
              remainingAmount: newRemaining,
              paidFull: newRemaining === 0,
              status: newStatus,
            },
          });
        } else {
          await prisma.invoice.update({
            where: { id: linkedInv.id },
            data: {
              subtotal: newSubtotal,
              grandTotal: newGrandTotal,
              netProfit: newGrandTotal - totalExpense,
              dpAmount: alreadyPaid,
              paymentType: alreadyPaid > 0 && newRemaining > 0 ? "DP" : linkedInv.paymentType,
              remainingAmount: newRemaining,
              paidFull: newRemaining === 0,
              status: newStatus,
              items: [...(linkedInv.items || []), lateItem],
            } as any,
          });
        }

        revalidatePath("/admin/invoice/list");
        revalidatePath(`/admin/invoice/${linkedInv.id}`);
        revalidatePath("/admin/reports");
        revalidatePath("/admin/dashboard");
      }
    }

    revalidatePath("/admin/agreement");
    revalidatePath("/admin/agreement/schedule");
    revalidatePath("/admin/bookings/schedule");
    revalidatePath("/admin/bookings");

    let actor: any = isDatabaseEnabled ? null : { name: "Admin", role: "admin" };
    try {
      const session = await auth();
      if (session?.user) actor = session.user;
    } catch {
      // ignore
    }
    if (actor) {
      await logActivity({
        actor,
        action: nextReturned ? "Tandai Unit Kembali" : "Ubah Status Pengembalian",
        module: "Pengembalian",
        detail: `${d.renterName} • ${d.vehicleName}${d.policeNumber ? ` (${d.policeNumber})` : ""}${lateFee > 0 ? ` • Denda Rp ${lateFee.toLocaleString("id-ID")}` : ""}`,
        targetId: contractId,
      });
    }

    return NextResponse.json({ success: true, returned: nextReturned, lateFee });
  } catch (error) {
    console.error("PATCH /api/admin/notifications error:", error);
    return NextResponse.json(
      { error: "Gagal memperbarui status pengembalian" },
      { status: 500 }
    );
  }
}
