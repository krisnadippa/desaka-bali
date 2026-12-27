import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { requireSuperAdmin } from "@/lib/auth-helper";
import {
  createDestinationCity,
  deleteDestinationCity,
  listDestinationCities,
  toggleDestinationCity,
} from "@/lib/destination-cities";

export async function GET() {
  try {
    await requireSuperAdmin();
    const list = await listDestinationCities();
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
    const name = String(body?.name || "").trim();
    if (!name) {
      return NextResponse.json(
        { error: "Nama destinasi/kota wajib diisi." },
        { status: 400 }
      );
    }
    const created = await createDestinationCity(name);
    revalidatePath("/destinasi");
    revalidatePath("/admin/packages");
    revalidatePath("/");
    return NextResponse.json({ item: created });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || "Gagal menambah destinasi" },
      { status: 500 }
    );
  }
}

export async function PATCH(request: NextRequest) {
  try {
    await requireSuperAdmin();
    const body = await request.json();
    const id = String(body?.id || "").trim();
    const isActive = Boolean(body?.isActive);
    if (!id) {
      return NextResponse.json({ error: "ID wajib diisi" }, { status: 400 });
    }
    const updated = await toggleDestinationCity(id, isActive);
    revalidatePath("/destinasi");
    revalidatePath("/admin/packages");
    revalidatePath("/");
    return NextResponse.json({ item: updated });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || "Gagal memperbarui destinasi" },
      { status: 500 }
    );
  }
}

export async function DELETE(request: NextRequest) {
  try {
    await requireSuperAdmin();
    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id") || "";
    if (!id) {
      return NextResponse.json({ error: "ID wajib diisi" }, { status: 400 });
    }
    await deleteDestinationCity(id);
    revalidatePath("/destinasi");
    revalidatePath("/admin/packages");
    revalidatePath("/");
    return NextResponse.json({ success: true });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || "Gagal menghapus destinasi" },
      { status: 500 }
    );
  }
}
