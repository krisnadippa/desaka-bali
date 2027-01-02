import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { auth } from "@/auth";
import prisma, { isDatabaseEnabled } from "@/lib/prisma";
import { isRangeAvailableWithTime } from "@/lib/rental-availability";
import { enrichBookingsWithInvoices } from "@/lib/booking-sync";
import { logActivity } from "@/lib/activity-log";
import { sendPushToRoles } from "@/lib/web-push";
import { getBookedRangesByVehicle, getRangesForVehicle } from "@/lib/vehicle-schedule";
import { createContract, deleteContract, listContracts, updateContract } from "@/lib/rental-storage";
import { buildContractDataFromInvoiceOrBooking } from "@/lib/rental-agreement";
import { extractPlateFromDescription } from "@/lib/vehicle-meta";
import {
  createBooking,
  deleteBooking,
  getBookingById,
  listBookings,
  updateBooking,
} from "@/lib/booking-storage";

async function getAdminUser() {
  try {
    const session = await auth();
    if (session?.user) return session.user as any;
  } catch {
    // ignore
  }
  return isDatabaseEnabled ? null : { name: "Admin", role: "admin" };
}

async function isAdminSession(): Promise<boolean> {
  if (!isDatabaseEnabled) return true;
  try {
    const session = await auth();
    return Boolean(session?.user);
  } catch {
    return false;
  }
}

function generateInvoiceNum(): string {
  const now = new Date();
  const dateStr = now.toISOString().slice(2, 10).replace(/-/g, "");
  const seq = String(Math.floor(Math.random() * 900) + 100);
  return `INV-${dateStr}-${seq}`;
}

export async function GET(request: NextRequest) {
  try {
    const isAdmin = await isAdminSession();
    if (!isAdmin) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const status = searchParams.get("status") ?? "All";
    const search = searchParams.get("search") ?? "";

    const rawList = await listBookings({ status: "All", search });
    const enriched = await enrichBookingsWithInvoices(rawList);
    const list =
      status === "All"
        ? enriched
        : enriched.filter((b) => b.status === status);
    return NextResponse.json({ list, total: list.length });
  } catch (error) {
    console.error("GET /api/bookings error:", error);
    return NextResponse.json(
      { error: "Gagal mengambil daftar booking" },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const customerName = String(body?.customerName || "").trim();
    const customerPhone = String(body?.customerPhone || "").trim();
    const deliveryLocation = String(body?.deliveryLocation || "").trim();
    const mapsUrl = body?.mapsUrl ? String(body.mapsUrl).trim() : null;
    const vehicleId = String(body?.vehicleId || "").trim();
    const vehicleName = String(body?.vehicleName || "").trim();
    const startDate = String(body?.startDate || "").trim();
    const pickupTime = String(body?.pickupTime || "09:00").trim();
    const endDate = String(body?.endDate || startDate).trim();
    const returnTime = String(body?.returnTime || "09:00").trim();
    const durationDays = Math.max(1, Number(body?.durationDays || 1));
    const dailyRate = Math.max(0, Number(body?.dailyRate || 0));
    const totalPrice = Math.max(0, Number(body?.totalPrice ?? dailyRate * durationDays));
    const serviceMode = body?.serviceMode === "with_driver" ? "with_driver" : "self_drive";
    const notes = body?.notes ? String(body.notes).trim() : null;

    if (!customerName || !customerPhone || !deliveryLocation || !vehicleName || !startDate) {
      return NextResponse.json(
        { error: "Nama, nomor telepon, alamat pengiriman, kendaraan, dan tanggal wajib diisi" },
        { status: 400 }
      );
    }

    const isBackupBooking = vehicleId === "__backup__";

    if (!isBackupBooking) {
      // Check checkout-day-free availability across active agreements, approved bookings & invoices
      const [bookedMap, matchedVehicle] = await Promise.all([
        getBookedRangesByVehicle(),
        vehicleId
          ? prisma.vehicle.findUnique({ where: { id: vehicleId } })
          : prisma.vehicle.findFirst({ where: { name: vehicleName } }),
      ]);
      const totalUnits = Math.max(1, Number((matchedVehicle as any)?.totalUnits || 1));
      const existingRanges = getRangesForVehicle(bookedMap, vehicleId, vehicleName);
      if (
        !isRangeAvailableWithTime(
          existingRanges,
          totalUnits,
          startDate,
          pickupTime,
          endDate || startDate,
          returnTime
        )
      ) {
        return NextResponse.json(
          {
            error:
              "Unit pada tanggal dan jam tersebut masih dipakai penyewa sebelumnya. Silakan pilih jam setelah pengembalian atau tanggal lain.",
          },
          { status: 409 }
        );
      }
    }

    const booking = await createBooking({
      customerName,
      customerPhone,
      deliveryLocation,
      mapsUrl,
      vehicleId,
      vehicleName,
      startDate,
      pickupTime,
      endDate: endDate || startDate,
      returnTime,
      durationDays,
      dailyRate,
      totalPrice,
      serviceMode,
      notes,
    });

    revalidatePath("/admin/bookings");
    try {
      await sendPushToRoles(["admin", "superadmin"], {
        title: "Orderan Booking Baru!",
        body: `${customerName} • ${vehicleName} (${startDate} jam ${pickupTime})`,
        url: "/admin/bookings",
        tag: `new-booking-${booking.id}`,
      });
    } catch {
      // non-blocking push
    }
    const actor = await getAdminUser();
    if (actor) {
      await logActivity({
        actor,
        action: "Buat Booking",
        module: "Booking",
        detail: `${booking.bookingCode} • ${customerName} (${vehicleName})`,
        targetId: booking.id,
      });
    }
    return NextResponse.json({ booking });
  } catch (error) {
    console.error("POST /api/bookings error:", error);
    return NextResponse.json(
      { error: "Gagal menyimpan data booking" },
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
    const id = searchParams.get("id");
    if (!id) {
      return NextResponse.json({ error: "ID booking diperlukan" }, { status: 400 });
    }

    const existing = await getBookingById(id);
    if (!existing) {
      return NextResponse.json({ error: "Booking tidak ditemukan" }, { status: 404 });
    }

    const body = await request.json();
    const action = String(body?.action || "");
    const backupPlate = String(body?.backupPlate || "").trim().toUpperCase();

    if (action === "approve") {
      const isBackupUnit = existing.vehicleId === "__backup__";
      const noteBackupMatch = (existing.notes || "").match(
        /(?:Unit Cadangan|Plat Kendaraan Lain):\s*([^•\n]+)/i
      );
      const notePlateMatch = extractPlateFromDescription(existing.notes);
      const effectivePlate =
        backupPlate ||
        (noteBackupMatch ? noteBackupMatch[1].trim().toUpperCase() : "") ||
        notePlateMatch.toUpperCase();

      if (existing.status !== "Approved" && !isBackupUnit) {
        const [bookedMap, matchedVehicle] = await Promise.all([
          getBookedRangesByVehicle(),
          existing.vehicleId
            ? prisma.vehicle.findUnique({ where: { id: existing.vehicleId } })
            : prisma.vehicle.findFirst({ where: { name: existing.vehicleName } }),
        ]);
        const totalUnits = Math.max(1, Number((matchedVehicle as any)?.totalUnits || 1));
        const existingRanges = getRangesForVehicle(
          bookedMap,
          existing.vehicleId,
          existing.vehicleName
        );
        const startD = existing.startDate;
        const endD = existing.endDate || existing.startDate;
        const pTime = existing.pickupTime || "09:00";
        const rTime = existing.returnTime || "09:00";

        if (
          !backupPlate &&
          !isRangeAvailableWithTime(
            existingRanges,
            totalUnits,
            startD,
            pTime,
            endD,
            rTime
          )
        ) {
          return NextResponse.json(
            {
              error: `Unit ${existing.vehicleName} sudah penuh (${totalUnits}/${totalUnits} unit terpakai) pada jadwal ${startD} (${pTime}) s/d ${endD} (${rTime}). Masukkan Nomor Plat (DK) Unit Cadangan untuk tetap menyetujui booking ini.`,
              code: "UNIT_FULL",
              totalUnits,
            },
            { status: 409 }
          );
        }
      }

      let invoiceId = existing.invoiceId || null;
      let invoiceNumber = existing.invoiceNumber || null;

      if (!invoiceId) {
        invoiceNumber = existing.bookingCode || generateInvoiceNum();
        const invStart = new Date(`${existing.startDate}T12:00:00.000Z`);
        const invEnd = new Date(`${existing.endDate || existing.startDate}T12:00:00.000Z`);

        const createdInv: any = await prisma.invoice.create({
          data: {
            invoiceNumber,
            customerName: existing.customerName,
            customerPhone: existing.customerPhone,
            customerEmail: null,
            invoiceDate: Number.isNaN(invStart.getTime()) ? new Date() : invStart,
            dueDate: Number.isNaN(invEnd.getTime()) ? new Date() : invEnd,
            status: "Pending",
            paymentMethod: "Bank Transfer",
            currency: "IDR",
            paymentType: "Full",
            dpAmount: 0,
            remainingAmount: 0,
            paidFull: false,
            notes: `Tanggal Sewa: ${existing.startDate} (${existing.pickupTime}) • Tanggal Kembali: ${existing.endDate} (${existing.returnTime}) • Alamat Pengiriman: ${existing.deliveryLocation}${backupPlate ? ` • Unit Cadangan: ${backupPlate}` : ""}${existing.notes ? ` • Catatan: ${existing.notes.replace(/\s*\[Plat:\s*[^\]]+\]/gi, "").trim()}` : ""}`,
            subtotal: existing.totalPrice,
            discount: 0,
            tax: 0,
            grandTotal: existing.totalPrice,
            totalExpense: 0,
            netProfit: 0,
            items: {
              create: [
                {
                  type: "Kendaraan",
                  name: existing.vehicleName,
                  description: `${existing.startDate} (${existing.pickupTime}) s/d ${existing.endDate} (${existing.returnTime}) • ${existing.deliveryLocation} [${existing.serviceMode === "with_driver" ? "Dengan Driver" : "Lepas Kunci"}]${effectivePlate ? ` [Plat: ${effectivePlate}]` : ""}${isBackupUnit || backupPlate ? " [Unit Cadangan]" : ""}`,
                  quantity: existing.durationDays,
                  price: existing.dailyRate,
                  subtotal: existing.totalPrice,
                },
              ],
            },
          },
        });
        invoiceId = createdInv?.id || null;
      }

      const nextNotes = backupPlate
        ? [existing.notes, `Unit Cadangan: ${backupPlate}`].filter(Boolean).join(" • ")
        : existing.notes;

      const updated = await updateBooking(id, {
        status: "Approved",
        invoiceId,
        invoiceNumber,
        notes: nextNotes,
      });

      // Otomatis buat Agreement langsung ke Agreement List (untuk sewa lepas kunci / self-drive)
      if (existing.serviceMode !== "with_driver" && invoiceId && invoiceNumber) {
        const contractsRes = await listContracts({ all: true }).catch(() => ({ list: [] as any[] }));
        const alreadyExists = contractsRes.list.some(
          (c: any) =>
            (c.data?.invoiceId && c.data.invoiceId === invoiceId) ||
            (c.data?.invoiceNumber && c.data.invoiceNumber === invoiceNumber)
        );
        if (!alreadyExists) {
          await createContract(
            buildContractDataFromInvoiceOrBooking({
              invoiceId,
              invoiceNumber,
              customerName: existing.customerName,
              customerPhone: existing.customerPhone,
              deliveryLocation: existing.deliveryLocation,
              mapsUrl: existing.mapsUrl || "",
              vehicleId: existing.vehicleId || "",
              vehicleName: existing.vehicleName,
              policeNumber: effectivePlate,
              startDate: existing.startDate,
              startTime: existing.pickupTime || "09:00",
              endDate: existing.endDate || existing.startDate,
              endTime: existing.returnTime || "09:00",
              dailyRate: Number(existing.dailyRate || 0),
            })
          );
        }
      }

      revalidatePath("/admin/bookings");
      revalidatePath("/admin/bookings/schedule");
      revalidatePath("/admin/invoice/list");
      revalidatePath("/admin/agreement");
      revalidatePath("/admin/agreement/schedule");
      if (existing.vehicleId) {
        revalidatePath(`/kendaraan/${existing.vehicleId}`);
      }

      const actor = await getAdminUser();
      if (actor) {
        await logActivity({
          actor,
          action: "Setujui Booking",
          module: "Booking",
          detail: `${existing.bookingCode} • ${existing.customerName} (${existing.vehicleName}) → Invoice ${invoiceNumber}`,
          targetId: id,
        });
      }

      return NextResponse.json({ booking: updated });
    }

    if (action === "reject") {
      const updated = await updateBooking(id, { status: "Rejected" });
      revalidatePath("/admin/bookings");
      if (existing.vehicleId) {
        revalidatePath(`/kendaraan/${existing.vehicleId}`);
      }
      const actor = await getAdminUser();
      if (actor) {
        await logActivity({
          actor,
          action: "Tolak Booking",
          module: "Booking",
          detail: `${existing.bookingCode} • ${existing.customerName} (${existing.vehicleName})`,
          targetId: id,
        });
      }
      return NextResponse.json({ booking: updated });
    }

    return NextResponse.json({ error: "Aksi tidak valid" }, { status: 400 });
  } catch (error) {
    console.error("PATCH /api/bookings error:", error);
    return NextResponse.json(
      { error: "Gagal memperbarui status booking" },
      { status: 500 }
    );
  }
}

export async function PUT(request: NextRequest) {
  try {
    const isAdmin = await isAdminSession();
    if (!isAdmin) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");
    if (!id) {
      return NextResponse.json({ error: "ID booking diperlukan" }, { status: 400 });
    }

    const existing = await getBookingById(id);
    if (!existing) {
      return NextResponse.json({ error: "Booking tidak ditemukan" }, { status: 404 });
    }

    const body = await request.json();
    const customerName = String(body?.customerName ?? existing.customerName).trim();
    const customerPhone = String(body?.customerPhone ?? existing.customerPhone).trim();
    const deliveryLocation = String(body?.deliveryLocation ?? existing.deliveryLocation).trim();
    const mapsUrl = body?.mapsUrl !== undefined ? (body.mapsUrl ? String(body.mapsUrl).trim() : null) : existing.mapsUrl;
    const vehicleId = String(body?.vehicleId ?? existing.vehicleId).trim();
    const vehicleName = String(body?.vehicleName ?? existing.vehicleName).trim();
    const startDate = String(body?.startDate ?? existing.startDate).trim();
    const pickupTime = String(body?.pickupTime ?? existing.pickupTime).trim();
    const endDate = String(body?.endDate ?? existing.endDate).trim();
    const returnTime = String(body?.returnTime ?? existing.returnTime).trim();
    const durationDays = Math.max(1, Number(body?.durationDays ?? existing.durationDays ?? 1));
    const dailyRate = Math.max(0, Number(body?.dailyRate ?? existing.dailyRate ?? 0));
    const totalPrice = Math.max(0, Number(body?.totalPrice ?? dailyRate * durationDays));
    const serviceMode =
      body?.serviceMode !== undefined
        ? body.serviceMode === "with_driver"
          ? "with_driver"
          : "self_drive"
        : existing.serviceMode;
    const notes = body?.notes !== undefined ? (body.notes ? String(body.notes).trim() : null) : existing.notes;

    const finalEndDate = endDate || startDate;

    const updated = await updateBooking(id, {
      customerName,
      customerPhone,
      deliveryLocation,
      mapsUrl,
      vehicleId,
      vehicleName,
      startDate,
      pickupTime,
      endDate: finalEndDate,
      returnTime,
      durationDays,
      dailyRate,
      totalPrice,
      serviceMode,
      notes,
    });

    // Sinkronkan perubahan booking ke Invoice terkait (jika sudah ada)
    let syncedGrandTotal = totalPrice;
    let syncedInvoiceId = existing.invoiceId || null;
    const invNumTarget = existing.invoiceNumber || existing.bookingCode;
    const linkedInvoice: any = syncedInvoiceId
      ? await prisma.invoice.findUnique({
          where: { id: syncedInvoiceId },
          include: { items: true },
        })
      : invNumTarget
        ? await prisma.invoice.findFirst({
            where: { invoiceNumber: invNumTarget },
            include: { items: true },
          })
        : null;

    const noteBackupMatch = (notes || "").match(
      /(?:Unit Cadangan|Plat Kendaraan Lain):\s*([^•\n]+)/i
    );
    const bodyPlate = body?.plateNumber ? String(body.plateNumber).trim().toUpperCase() : "";
    const noteDirectPlate = extractPlateFromDescription(notes);
    const editedPlate =
      bodyPlate ||
      (noteBackupMatch ? noteBackupMatch[1].trim().toUpperCase() : "") ||
      noteDirectPlate.toUpperCase();

    if (linkedInvoice) {
      syncedInvoiceId = linkedInvoice.id;
      const invStart = new Date(`${startDate}T12:00:00.000Z`);
      const invEnd = new Date(`${finalEndDate}T12:00:00.000Z`);
      const items: any[] = Array.isArray(linkedInvoice.items) ? linkedInvoice.items : [];
      const firstVehItem = items.find((it) => it.type === "Kendaraan");
      const sameVehicle =
        firstVehItem &&
        (firstVehItem.name || "").trim().toLowerCase() === vehicleName.toLowerCase();
      const isBackup =
        vehicleId === "__backup__" ||
        (sameVehicle &&
          (firstVehItem?.description || "").toLowerCase().includes("unit cadangan"));
      const existingPlate =
        editedPlate ||
        (sameVehicle ? extractPlateFromDescription(firstVehItem?.description) : "");
      const nextVehDesc = `${startDate} (${pickupTime}) s/d ${finalEndDate} (${returnTime}) • ${deliveryLocation} [${
        serviceMode === "with_driver" ? "Dengan Driver" : "Lepas Kunci"
      }]${existingPlate ? ` [Plat: ${existingPlate}]` : ""}${isBackup ? " [Unit Cadangan]" : ""}`;

      if (firstVehItem) {
        await prisma.invoiceItem.update({
          where: { id: firstVehItem.id },
          data: {
            name: vehicleName,
            description: nextVehDesc,
            quantity: durationDays,
            price: dailyRate,
            subtotal: totalPrice,
          },
        });
      }

      const otherItemsTotal = items
        .filter((it) => it.id !== firstVehItem?.id)
        .reduce((sum, it) => sum + (Number(it.subtotal) || 0), 0);
      const nextSubtotal = (firstVehItem ? totalPrice : 0) + otherItemsTotal;
      const discount = Number(linkedInvoice.discount || 0);
      const tax = Number(linkedInvoice.tax || 0);
      const nextGrandTotal = Math.max(0, nextSubtotal - discount + tax);
      syncedGrandTotal = nextGrandTotal;

      const dpAmount = Number(linkedInvoice.dpAmount || 0);
      const nextRemaining =
        linkedInvoice.paymentType === "DP" && !linkedInvoice.paidFull
          ? Math.max(0, nextGrandTotal - dpAmount)
          : 0;
      const collected =
        linkedInvoice.paidFull || linkedInvoice.status === "Paid"
          ? nextGrandTotal
          : dpAmount;
      const nextNetProfit = collected - Number(linkedInvoice.totalExpense || 0);

      await prisma.invoice.update({
        where: { id: linkedInvoice.id },
        data: {
          customerName,
          customerPhone,
          invoiceDate: Number.isNaN(invStart.getTime()) ? linkedInvoice.invoiceDate : invStart,
          dueDate: Number.isNaN(invEnd.getTime()) ? linkedInvoice.dueDate : invEnd,
          notes: `Tanggal Sewa: ${startDate} (${pickupTime}) • Tanggal Kembali: ${finalEndDate} (${returnTime}) • Alamat Pengiriman: ${deliveryLocation}${
            notes ? ` • Catatan: ${notes}` : ""
          }`,
          subtotal: nextSubtotal,
          grandTotal: nextGrandTotal,
          remainingAmount: nextRemaining,
          netProfit: nextNetProfit,
        },
      });
    }

    // Sinkronkan perubahan booking ke Agreement / RentalContract terkait (jika sudah ada)
    const contractsRes = await listContracts({ all: true }).catch(() => ({ list: [] as any[] }));
    const matchedContracts = contractsRes.list.filter(
      (c: any) =>
        (syncedInvoiceId && c.data?.invoiceId === syncedInvoiceId) ||
        (invNumTarget && c.data?.invoiceNumber === invNumTarget)
    );
    for (const c of matchedContracts) {
      const sameVeh =
        (c.data?.vehicleName || "").trim().toLowerCase() === vehicleName.toLowerCase();
      await updateContract(c.id, {
        ...c.data,
        renterName: customerName,
        phone: customerPhone,
        vehicleId:
          vehicleId === "__backup__"
            ? "__backup__"
            : vehicleId || (sameVeh ? c.data?.vehicleId || "" : ""),
        vehicleName,
        policeNumber: editedPlate || (sameVeh ? c.data?.policeNumber || "" : ""),
        startDate,
        startTime: pickupTime,
        endDate: finalEndDate,
        endTime: returnTime,
        durationDays,
        dailyRate,
        totalCost: syncedGrandTotal,
        deliveryLocation,
        mapsUrl: mapsUrl || "",
      });
    }

    revalidatePath("/admin/bookings");
    revalidatePath("/admin/bookings/schedule");
    revalidatePath("/admin/invoice/list");
    if (syncedInvoiceId) {
      revalidatePath(`/admin/invoice/${syncedInvoiceId}`);
    }
    revalidatePath("/admin/agreement");
    revalidatePath("/admin/agreement/schedule");
    revalidatePath("/kendaraan");
    if (existing.vehicleId && existing.vehicleId !== vehicleId) {
      revalidatePath(`/kendaraan/${existing.vehicleId}`);
    }
    if (vehicleId) {
      revalidatePath(`/kendaraan/${vehicleId}`);
    }

    const actor = await getAdminUser();
    if (actor) {
      await logActivity({
        actor,
        action: "Edit Booking",
        module: "Booking",
        detail: `${existing.bookingCode} • ${updated?.customerName || existing.customerName} (${updated?.vehicleName || existing.vehicleName})`,
        targetId: id,
      });
    }

    return NextResponse.json({ booking: updated });
  } catch (error) {
    console.error("PUT /api/bookings error:", error);
    return NextResponse.json(
      { error: "Gagal memperbarui data booking" },
      { status: 500 }
    );
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const isAdmin = await isAdminSession();
    if (!isAdmin) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");
    if (!id) {
      return NextResponse.json({ error: "ID booking diperlukan" }, { status: 400 });
    }

    const existing = await getBookingById(id);
    const deleted = await deleteBooking(id);
    if (!deleted) {
      return NextResponse.json({ error: "Booking tidak ditemukan" }, { status: 404 });
    }

    // Hapus juga Invoice & Agreement terkait agar jadwal & ketersediaan kendaraan langsung kosong
    if (existing) {
      const invNumTarget = existing.invoiceNumber || existing.bookingCode;
      let deletedInvId = existing.invoiceId || null;
      if (deletedInvId) {
        await prisma.invoice.delete({ where: { id: deletedInvId } }).catch(() => null);
      } else if (invNumTarget) {
        const matchedInv = await prisma.invoice
          .findFirst({ where: { invoiceNumber: invNumTarget }, select: { id: true } })
          .catch(() => null);
        if (matchedInv?.id) {
          deletedInvId = matchedInv.id;
          await prisma.invoice.delete({ where: { id: matchedInv.id } }).catch(() => null);
        }
      }

      const contractsRes = await listContracts({ all: true }).catch(() => ({ list: [] as any[] }));
      for (const c of contractsRes.list) {
        const matchInvId = deletedInvId && c.data?.invoiceId === deletedInvId;
        const matchInvNum = invNumTarget && c.data?.invoiceNumber === invNumTarget;
        if (matchInvId || matchInvNum) {
          await deleteContract(c.id).catch(() => false);
        }
      }
    }

    revalidatePath("/admin/bookings");
    revalidatePath("/admin/bookings/schedule");
    revalidatePath("/admin/invoice/list");
    revalidatePath("/admin/agreement");
    revalidatePath("/admin/agreement/schedule");
    revalidatePath("/kendaraan");
    if (existing?.vehicleId) {
      revalidatePath(`/kendaraan/${existing.vehicleId}`);
    }
    const actor = await getAdminUser();
    if (actor) {
      await logActivity({
        actor,
        action: "Hapus Booking",
        module: "Booking",
        detail: `${existing?.bookingCode || id} • ${existing?.customerName || ""}`.trim(),
        targetId: id,
      });
    }
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("DELETE /api/bookings error:", error);
    return NextResponse.json(
      { error: "Gagal menghapus booking" },
      { status: 500 }
    );
  }
}
