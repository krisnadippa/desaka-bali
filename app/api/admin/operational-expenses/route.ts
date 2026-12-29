import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireSuperAdmin } from "@/lib/auth-helper";
import { formatPlateNumber } from "@/lib/vehicle-meta";

const VALID_CATEGORIES = [
  "Gaji",
  "Angsuran",
  "Sparepart / Service",
  "Biaya Lain-lain",
] as const;

export async function GET() {
  try {
    await requireSuperAdmin();
    const list = (prisma as any).operationalExpense
      ? await (prisma as any).operationalExpense.findMany({
          orderBy: [{ date: "desc" }, { createdAt: "desc" }],
        })
      : await prisma.$queryRaw`
          SELECT * FROM "OperationalExpense"
          ORDER BY "date" DESC, "createdAt" DESC
        `;
    return NextResponse.json({ list });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || "Unauthorized" },
      { status: err?.message?.includes("Forbidden") ? 403 : 401 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    await requireSuperAdmin();
    const body = await request.json();

    const category = String(body?.category || "").trim();
    if (!VALID_CATEGORIES.includes(category as any)) {
      return NextResponse.json(
        { error: "Kategori pengeluaran tidak valid." },
        { status: 400 }
      );
    }

    const title = String(body?.title || "").trim();
    const amount = Number(body?.amount || 0);
    const dateStr = String(body?.date || "").trim();

    if (!title) {
      return NextResponse.json(
        { error: "Judul / keterangan pengeluaran wajib diisi." },
        { status: 400 }
      );
    }
    if (!Number.isFinite(amount) || amount <= 0) {
      return NextResponse.json(
        { error: "Nominal pengeluaran harus lebih dari 0." },
        { status: 400 }
      );
    }

    const isVehicleLinked =
      category === "Angsuran" || category === "Sparepart / Service";

    const vehicleId = isVehicleLinked && body?.vehicleId ? String(body.vehicleId).trim() : null;
    const vehicleName =
      isVehicleLinked && body?.vehicleName ? String(body.vehicleName).trim() : null;
    const plateRaw =
      isVehicleLinked && body?.plateNumber ? String(body.plateNumber).trim() : "";
    const plateNumber = plateRaw ? formatPlateNumber(plateRaw) : null;

    if (isVehicleLinked && !vehicleName) {
      return NextResponse.json(
        { error: "Untuk Angsuran atau Sparepart / Service, silakan pilih kendaraan terlebih dahulu." },
        { status: 400 }
      );
    }

    const parsedDate = dateStr ? new Date(`${dateStr}T00:00:00`) : new Date();
    const finalDate = Number.isNaN(parsedDate.getTime()) ? new Date() : parsedDate;
    const notes = body?.notes ? String(body.notes).trim() : null;

    let created: any;
    if ((prisma as any).operationalExpense) {
      created = await (prisma as any).operationalExpense.create({
        data: {
          category,
          title,
          amount,
          date: finalDate,
          vehicleId,
          vehicleName,
          plateNumber,
          notes,
        },
      });
    } else {
      const id = `opexp_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
      const rows = await prisma.$queryRaw<any[]>`
        INSERT INTO "OperationalExpense" (
          "id", "category", "title", "amount", "date",
          "vehicleId", "vehicleName", "plateNumber", "notes", "createdAt", "updatedAt"
        ) VALUES (
          ${id}, ${category}, ${title}, ${amount}, ${finalDate},
          ${vehicleId}, ${vehicleName}, ${plateNumber}, ${notes}, NOW(), NOW()
        )
        RETURNING *
      `;
      created = rows[0];
    }

    revalidatePath("/admin/reports");
    revalidatePath("/admin/reports/expenses");
    return NextResponse.json({ item: created });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || "Gagal menyimpan pengeluaran" },
      { status: 500 }
    );
  }
}

export async function DELETE(request: NextRequest) {
  try {
    await requireSuperAdmin();
    const id = request.nextUrl.searchParams.get("id");
    if (!id) {
      return NextResponse.json({ error: "ID wajib diisi." }, { status: 400 });
    }
    if ((prisma as any).operationalExpense) {
      await (prisma as any).operationalExpense.delete({ where: { id } });
    } else {
      await prisma.$executeRaw`
        DELETE FROM "OperationalExpense" WHERE "id" = ${id}
      `;
    }
    revalidatePath("/admin/reports");
    revalidatePath("/admin/reports/expenses");
    return NextResponse.json({ ok: true });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || "Gagal menghapus pengeluaran" },
      { status: 500 }
    );
  }
}
