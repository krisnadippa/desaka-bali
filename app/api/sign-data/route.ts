import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { auth } from "@/auth";
import { isDatabaseEnabled, prisma } from "@/lib/prisma";
import { deleteBooking, listBookings } from "@/lib/booking-storage";
import { extractDriverModeFromDescription, extractPlateFromDescription } from "@/lib/vehicle-meta";
import { RentalFormData } from "@/lib/rental-agreement";
import { logActivity } from "@/lib/activity-log";
import {
  createContract,
  deleteContract,
  getContractById,
  listContracts,
  updateContract,
} from "@/lib/rental-storage";

async function getSessionUser() {
  try {
    const session = await auth();
    if (session?.user) return session.user as any;
  } catch {
    // ignore
  }
  return isDatabaseEnabled ? null : { name: "Admin", role: "admin" };
}

async function isAdminSession(): Promise<boolean> {
  if (!isDatabaseEnabled) {
    return true;
  }
  try {
    const session = await auth();
    return Boolean(session?.user);
  } catch {
    return false;
  }
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");

    // Public single-contract lookup by ID
    if (id) {
      const record = await getContractById(id);
      if (!record) {
        return NextResponse.json(
          { error: "Data kontrak tidak ditemukan" },
          { status: 404 }
        );
      }
      return NextResponse.json({
        id: record.id,
        data: record.data,
        createdAt: record.createdAt,
      });
    }

    // List / Pending / Excel export requires admin session
    const isAdmin = await isAdminSession();
    if (!isAdmin) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const fromInvoice = searchParams.get("fromInvoice");
    if (fromInvoice) {
      const inv: any = await prisma.invoice.findUnique({
        where: { id: fromInvoice },
        include: { items: true },
      });
      if (!inv) {
        return NextResponse.json({ error: "Invoice tidak ditemukan" }, { status: 404 });
      }
      const { list: existingContracts } = await listContracts({ all: true });
      const existingContract = existingContracts.find(
        (c) =>
          (c.data.invoiceId && c.data.invoiceId === inv.id) ||
          (inv.invoiceNumber && c.data.invoiceNumber === inv.invoiceNumber)
      );
      if (existingContract) {
        return NextResponse.json({
          existingContract: {
            id: existingContract.id,
            data: existingContract.data,
          },
        });
      }
      const items = Array.isArray(inv.items) ? inv.items : [];
      const deliveryFee = items
        .filter((it: any) => it.type === "Ongkir" || it.itemType === "Ongkir")
        .reduce(
          (sum: number, it: any) =>
            sum + (Number(it.subtotal) || Number(it.price) * Number(it.quantity) || 0),
          0
        );
      const vehicleItem =
        items.find((it: any) => it.type === "Kendaraan" || it.itemType === "Kendaraan") ||
        items[0] ||
        null;
      const allBookings = await listBookings();
      const linkedBooking = allBookings.find(
        (b) => b.invoiceId === inv.id || b.invoiceNumber === inv.invoiceNumber
      );
      const startStr =
        inv.invoiceDate instanceof Date
          ? inv.invoiceDate.toISOString().split("T")[0]
          : String(inv.invoiceDate || "").split("T")[0];
      const dueStr =
        inv.dueDate instanceof Date
          ? inv.dueDate.toISOString().split("T")[0]
          : String(inv.dueDate || "").split("T")[0];

      return NextResponse.json({
        invoice: {
          id: inv.id,
          invoiceNumber: inv.invoiceNumber,
          customerName: inv.customerName || "",
          customerPhone: inv.customerPhone || "",
          customerEmail: inv.customerEmail || "",
          address: linkedBooking?.deliveryLocation || "",
          deliveryLocation: linkedBooking?.deliveryLocation || "",
          mapsUrl: linkedBooking?.mapsUrl || "",
          startTime: linkedBooking?.pickupTime || "",
          endTime: linkedBooking?.returnTime || "",
          endDate: linkedBooking?.endDate || (dueStr > startStr ? dueStr : ""),
          invoiceDate: linkedBooking?.startDate || startStr,
          dueDate: linkedBooking?.endDate || dueStr,
          status: inv.status || "Pending",
          paymentType: inv.paymentType || "Full",
          dpAmount: Number(inv.dpAmount || 0),
          paidFull: Boolean(inv.paidFull),
          paidRemainingAmount: Number(inv.paidRemainingAmount || 0),
          discount: Number(inv.discount || 0),
          deliveryFee,
          grandTotal: Number(inv.grandTotal || 0),
          vehicleItem: vehicleItem
            ? {
                name: vehicleItem.name || vehicleItem.itemName || "",
                description: vehicleItem.description || "",
                policeNumber: extractPlateFromDescription(vehicleItem.description),
                quantity: Number(vehicleItem.quantity || 1),
                price: Number(vehicleItem.price || 0),
                subtotal: Number(vehicleItem.subtotal || 0),
              }
            : null,
        },
      });
    }

    const pending = searchParams.get("pending") === "true";
    if (pending) {
      const [invoices, contractsRes, allBookings] = await Promise.all([
        prisma.invoice.findMany({
          include: { items: true },
          orderBy: { createdAt: "desc" },
        }),
        listContracts({ all: true }),
        listBookings(),
      ]);

      const processedInvoiceIds = new Set(
        contractsRes.list.map((c) => c.data.invoiceId).filter(Boolean)
      );
      const processedInvoiceNumbers = new Set(
        contractsRes.list.map((c) => c.data.invoiceNumber).filter(Boolean)
      );

      const pendingList = (invoices as any[])
        .map((inv) => {
          const items = Array.isArray(inv.items) ? inv.items : [];
          const deliveryFee = items
        .filter((it: any) => it.type === "Ongkir" || it.itemType === "Ongkir")
        .reduce(
          (sum: number, it: any) =>
            sum + (Number(it.subtotal) || Number(it.price) * Number(it.quantity) || 0),
          0
        );
      const vehicleItem = items.find(
            (it: any) => it.type === "Kendaraan" || it.itemType === "Kendaraan"
          );
          return { inv, vehicleItem };
        })
        .filter(({ inv, vehicleItem }) => {
          if (!vehicleItem) return false;
          if (extractDriverModeFromDescription(vehicleItem.description) === "with_driver") {
            return false;
          }
          if (String(inv.status).toLowerCase() === "cancelled") return false;
          if (processedInvoiceIds.has(inv.id)) return false;
          if (processedInvoiceNumbers.has(inv.invoiceNumber)) return false;
          return true;
        })
        .map(({ inv, vehicleItem }) => {
          const items = Array.isArray(inv.items) ? inv.items : [];
          const deliveryFee = items
            .filter((it: any) => it.type === "Ongkir" || it.itemType === "Ongkir")
            .reduce(
              (sum: number, it: any) =>
                sum + (Number(it.subtotal) || Number(it.price) * Number(it.quantity) || 0),
              0
            );
          const linkedBooking = allBookings.find(
            (b) => b.invoiceId === inv.id || b.invoiceNumber === inv.invoiceNumber
          );
          const startStr =
            inv.invoiceDate instanceof Date
              ? inv.invoiceDate.toISOString().split("T")[0]
              : String(inv.invoiceDate || "").split("T")[0];
          const dueStr =
            inv.dueDate instanceof Date
              ? inv.dueDate.toISOString().split("T")[0]
              : String(inv.dueDate || "").split("T")[0];
          return {
            id: inv.id,
            invoiceNumber: inv.invoiceNumber,
            customerName: inv.customerName || "",
            customerPhone: inv.customerPhone || "",
            customerEmail: inv.customerEmail || "",
            address: linkedBooking?.deliveryLocation || "",
            deliveryLocation: linkedBooking?.deliveryLocation || "",
            mapsUrl: linkedBooking?.mapsUrl || "",
            startTime: linkedBooking?.pickupTime || "",
            endTime: linkedBooking?.returnTime || "",
            endDate: linkedBooking?.endDate || (dueStr > startStr ? dueStr : ""),
            invoiceDate: linkedBooking?.startDate || startStr,
            dueDate: linkedBooking?.endDate || dueStr,
            status: inv.status || "Pending",
            paymentType: inv.paymentType || "Full",
            dpAmount: Number(inv.dpAmount || 0),
            paidFull: Boolean(inv.paidFull),
            paidRemainingAmount: Number(inv.paidRemainingAmount || 0),
            discount: Number(inv.discount || 0),
            deliveryFee,
            grandTotal: Number(inv.grandTotal || 0),
            vehicleItem: {
              name: vehicleItem.name || vehicleItem.itemName || "",
              description: vehicleItem.description || "",
              policeNumber: extractPlateFromDescription(vehicleItem.description),
              quantity: Number(vehicleItem.quantity || 1),
              price: Number(vehicleItem.price || 0),
              subtotal: Number(vehicleItem.subtotal || 0),
            },
          };
        });

      return NextResponse.json({
        list: pendingList,
        total: pendingList.length,
      });
    }

    const search = searchParams.get("search") ?? "";
    const all = searchParams.get("all") === "true";
    const page = Number(searchParams.get("page") ?? "1") || 1;
    const limit = Number(searchParams.get("limit") ?? "10") || 10;

    const result = await listContracts({ search, page, limit, all });
    return NextResponse.json(result);
  } catch (error) {
    console.error("GET /api/sign-data error:", error);
    return NextResponse.json(
      { error: "Gagal mengambil data kontrak" },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");
    const body = await request.json();
    const customerSignOnly = Boolean(body?.customerSignOnly);
    const incomingData = (body?.data ?? body) as Partial<RentalFormData>;
    const isAdmin = await isAdminSession();

    // Create new contract -> Admin only
    if (!id) {
      if (!isAdmin) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
      }
      const created = await createContract(incomingData as RentalFormData);
      const actor = await getSessionUser();
      if (actor) {
        await logActivity({
          actor,
          action: "Buat Agreement",
          module: "Agreement",
          detail: `${created.id} • ${created.data.renterName} (${created.data.vehicleName}${created.data.policeNumber ? ` • ${created.data.policeNumber}` : ""})`,
          targetId: created.id,
        });
      }
      return NextResponse.json({
        id: created.id,
        data: created.data,
        createdAt: created.createdAt,
      });
    }

    // Update existing contract
    const existing = await getContractById(id);
    if (!existing) {
      return NextResponse.json(
        { error: "Data kontrak tidak ditemukan" },
        { status: 404 }
      );
    }

    if (customerSignOnly || !isAdmin) {
      // Customer-side signature only: read-only review, only signatureRenter can be updated
      const nextSignature =
        typeof incomingData.signatureRenter === "string"
          ? incomingData.signatureRenter
          : existing.data.signatureRenter;

      if (!nextSignature) {
        return NextResponse.json(
          { error: "Tanda tangan penyewa wajib diisi" },
          { status: 400 }
        );
      }

      const sanitized: RentalFormData = {
        ...existing.data,
        signatureRenter: nextSignature,
      };
      const updated = await updateContract(id, sanitized);
      return NextResponse.json({
        id: updated!.id,
        data: updated!.data,
        createdAt: updated!.createdAt,
      });
    }

    if (isAdmin) {
      const merged: RentalFormData = {
        ...existing.data,
        ...incomingData,
        ktpPhotos: Array.isArray(incomingData.ktpPhotos)
          ? incomingData.ktpPhotos.slice(0, 2)
          : existing.data.ktpPhotos,
        carPhotos: Array.isArray(incomingData.carPhotos)
          ? incomingData.carPhotos.slice(0, 5)
          : existing.data.carPhotos,
      };
      const updated = await updateContract(id, merged);
      const actor = await getSessionUser();
      if (actor && updated) {
        const returnedJustMarked = !existing.data.returned && Boolean(updated.data.returned);
        await logActivity({
          actor,
          action: returnedJustMarked ? "Tandai Unit Kembali" : "Edit Agreement",
          module: returnedJustMarked ? "Pengembalian" : "Agreement",
          detail: `${updated.id} • ${updated.data.renterName} (${updated.data.vehicleName}${updated.data.policeNumber ? ` • ${updated.data.policeNumber}` : ""})`,
          targetId: updated.id,
        });
      }
      return NextResponse.json({
        id: updated!.id,
        data: updated!.data,
        createdAt: updated!.createdAt,
      });
    }

    // Customer-side partial update: only signatureRenter, photos, damageMarkers, and previously empty identity fields
    const identityFields: (keyof Pick<
      RentalFormData,
      "renterName" | "idType" | "idNumber" | "phone" | "email" | "address"
    >)[] = ["renterName", "idType", "idNumber", "phone", "email", "address"];

    const sanitized: RentalFormData = {
      ...existing.data,
      signatureRenter:
        typeof incomingData.signatureRenter === "string"
          ? incomingData.signatureRenter
          : existing.data.signatureRenter,
      ktpPhotos: Array.isArray(incomingData.ktpPhotos)
        ? incomingData.ktpPhotos.slice(0, 2)
        : existing.data.ktpPhotos,
      carPhotos: Array.isArray(incomingData.carPhotos)
        ? incomingData.carPhotos.slice(0, 5)
        : existing.data.carPhotos,
      damageMarkers: Array.isArray(incomingData.damageMarkers)
        ? incomingData.damageMarkers
        : existing.data.damageMarkers,
    };

    for (const field of identityFields) {
      const currentVal = existing.data[field];
      const nextVal = incomingData[field];
      if ((!currentVal || !String(currentVal).trim()) && typeof nextVal === "string" && nextVal.trim()) {
        sanitized[field] = nextVal.trim();
      }
    }

    const updated = await updateContract(id, sanitized);
    return NextResponse.json({
      id: updated!.id,
      data: updated!.data,
      createdAt: updated!.createdAt,
    });
  } catch (error) {
    console.error("POST /api/sign-data error:", error);
    return NextResponse.json(
      { error: "Gagal menyimpan data kontrak" },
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
      return NextResponse.json(
        { error: "Parameter id wajib diisi" },
        { status: 400 }
      );
    }

    const existing = await getContractById(id);
    const deleted = await deleteContract(id);
    if (!deleted) {
      return NextResponse.json(
        { error: "Data kontrak tidak ditemukan" },
        { status: 404 }
      );
    }

    // Hapus juga Booking & Invoice terkait agar unit kendaraan kembali tersedia
    const invId = existing?.data?.invoiceId;
    const invNum = existing?.data?.invoiceNumber;
    if (invId) {
      await prisma.invoice.delete({ where: { id: invId } }).catch(() => null);
    } else if (invNum) {
      await prisma.invoice.deleteMany({ where: { invoiceNumber: invNum } }).catch(() => null);
    }

    const allBookings = await listBookings().catch(() => []);
    for (const b of allBookings) {
      if (
        (invId && b.invoiceId === invId) ||
        (invNum && (b.invoiceNumber === invNum || b.bookingCode === invNum))
      ) {
        await deleteBooking(b.id).catch(() => false);
        if (b.vehicleId) {
          revalidatePath(`/kendaraan/${b.vehicleId}`);
        }
      }
    }

    revalidatePath("/admin/agreement");
    revalidatePath("/admin/agreement/schedule");
    revalidatePath("/admin/bookings");
    revalidatePath("/admin/bookings/schedule");
    revalidatePath("/admin/invoice/list");
    revalidatePath("/kendaraan");
    if (existing?.data?.vehicleId) {
      revalidatePath(`/kendaraan/${existing.data.vehicleId}`);
    }

    const actor = await getSessionUser();
    if (actor) {
      await logActivity({
        actor,
        action: "Hapus Agreement",
        module: "Agreement",
        detail: `${id} • ${existing?.data?.renterName || ""}`.trim(),
        targetId: id,
      });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("DELETE /api/sign-data error:", error);
    return NextResponse.json(
      { error: "Gagal menghapus data kontrak" },
      { status: 500 }
    );
  }
}
