import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { isDatabaseEnabled } from "@/lib/prisma";
import { removePushSubscription, savePushSubscription, sendPushToRoles } from "@/lib/web-push";

async function getSessionUser() {
  try {
    const session = await auth();
    if (session?.user) return session.user as any;
  } catch {
    // ignore
  }
  return isDatabaseEnabled ? null : { email: "admin@local", role: "admin" };
}

export async function GET() {
  return NextResponse.json({
    publicKey: (process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || "").trim(),
  });
}

export async function POST(request: NextRequest) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const endpoint = String(body?.endpoint || "").trim();
    const p256dh = String(body?.keys?.p256dh || "").trim();
    const authKey = String(body?.keys?.auth || "").trim();

    if (!endpoint || !p256dh || !authKey) {
      return NextResponse.json({ error: "Subscription tidak valid" }, { status: 400 });
    }

    const role = String(user.role || "admin").toLowerCase();
    await savePushSubscription({
      endpoint,
      p256dh,
      auth: authKey,
      userEmail: user.email || null,
      userRole: role,
    });

    let pushResult = { sent: 0, failed: 0 };
    if (body?.sendTest) {
      pushResult = await sendPushToRoles([role], {
        title: "Notifikasi Desaka Aktif!",
        body: "Perangkat ini siap menerima notifikasi orderan, pengantaran, & pengembalian.",
        url: role === "runner" ? "/admin/agreement" : "/admin/bookings",
        tag: "desaka-test",
      });
    }

    return NextResponse.json({ success: true, role, ...pushResult });
  } catch (error) {
    console.error("POST /api/push/subscribe error:", error);
    return NextResponse.json({ error: "Gagal menyimpan subscription" }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const body = await request.json().catch(() => ({}));
    const endpoint = String(body?.endpoint || "").trim();
    if (endpoint) {
      await removePushSubscription(endpoint);
    }
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("DELETE /api/push/subscribe error:", error);
    return NextResponse.json({ error: "Gagal menghapus subscription" }, { status: 500 });
  }
}
