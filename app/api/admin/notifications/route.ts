import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { isDatabaseEnabled } from "@/lib/prisma";
import { listBookings } from "@/lib/booking-storage";
import { getContractById, listContracts, updateContract } from "@/lib/rental-storage";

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

    await updateContract(contractId, {
      ...existing.data,
      returned: true,
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("PATCH /api/admin/notifications error:", error);
    return NextResponse.json(
      { error: "Gagal memperbarui status pengembalian" },
      { status: 500 }
    );
  }
}
