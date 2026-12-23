import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { listBookings } from "@/lib/booking-storage";
import { listContracts } from "@/lib/rental-storage";
import {
  hasPushBeenDispatched,
  markPushDispatched,
  sendPushToRoles,
} from "@/lib/web-push";

export const dynamic = "force-dynamic";

function getBaliDateTimeParts(): { date: string; time: string; nowMs: number } {
  const now = new Date();
  const fmt = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Asia/Makassar",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
  const parts = fmt.format(now).split(" ");
  const date = parts[0] || now.toISOString().split("T")[0];
  const time = (parts[1] || "09:00").slice(0, 5);
  return { date, time, nowMs: now.getTime() };
}

function toBaliMs(date: string, time: string): number {
  const norm = (time || "09:00").trim().replace(".", ":").slice(0, 5);
  return new Date(`${date}T${norm}:00+08:00`).getTime();
}

async function isAuthorized(request: NextRequest): Promise<boolean> {
  const cronSecret = (process.env.CRON_SECRET || "").trim();
  const authHeader = request.headers.get("authorization") || "";
  if (cronSecret && authHeader === `Bearer ${cronSecret}`) {
    return true;
  }
  if (request.headers.get("x-vercel-cron")) {
    return true;
  }
  try {
    const session = await auth();
    if (session?.user) return true;
  } catch {
    // ignore
  }
  return !cronSecret;
}

export async function GET(request: NextRequest) {
  if (!(await isAuthorized(request))) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { date: today, nowMs } = getBaliDateTimeParts();
    const [{ list: contracts }, bookings] = await Promise.all([
      listContracts({ all: true }),
      listBookings(),
    ]);

    let dispatchedCount = 0;

    // 1. Pengantaran unit hari ini (<= 60 menit lagi atau sudah masuk jam antar hari ini)
    for (const b of bookings) {
      if (b.status !== "Approved" || b.startDate !== today) continue;
      const pickupMs = toBaliMs(b.startDate, b.pickupTime || "09:00");
      if (Number.isNaN(pickupMs)) continue;
      const diffMins = Math.round((pickupMs - nowMs) / 60000);
      if (diffMins <= 60 && diffMins >= -120) {
        const key = `deliver-bk:${b.id}:${today}`;
        if (!(await hasPushBeenDispatched(key))) {
          await sendPushToRoles(["admin", "runner", "superadmin"], {
            title: "Jadwal Pengantaran Unit",
            body: `${b.vehicleName} untuk ${b.customerName} jam ${b.pickupTime || "09:00"} (${b.deliveryLocation})`,
            url: "/admin/bookings",
            tag: key,
          });
          await markPushDispatched(key);
          dispatchedCount++;
        }
      }
    }

    // 2. Pengembalian jatuh tempo (<= 60 menit lagi) & Terlambat kembali
    for (const c of contracts) {
      const d = c.data;
      if (d.cancelled || d.returned || !d.endDate) continue;
      const dueMs = toBaliMs(d.endDate, d.endTime || "09:00");
      if (Number.isNaN(dueMs)) continue;

      const diffMins = Math.round((dueMs - nowMs) / 60000);
      if (diffMins < 0) {
        // Terlambat kembali (kirim maksimal 1x per hari)
        const lateKey = `late-agr:${c.id}:${today}`;
        if (!(await hasPushBeenDispatched(lateKey))) {
          const lateHours = Math.max(1, Math.ceil((nowMs - dueMs) / 3600000));
          await sendPushToRoles(["admin", "runner", "superadmin"], {
            title: "Unit Terlambat Kembali!",
            body: `${d.vehicleName}${d.policeNumber ? ` (${d.policeNumber})` : ""} • ${d.renterName} terlambat ${lateHours} jam`,
            url: `/admin/agreement?edit=${encodeURIComponent(c.id)}`,
            tag: lateKey,
          });
          await markPushDispatched(lateKey);
          dispatchedCount++;
        }
      } else if (diffMins <= 60 && d.endDate === today) {
        // Jatuh tempo <= 60 menit lagi
        const dueKey = `due-agr:${c.id}:${today}`;
        if (!(await hasPushBeenDispatched(dueKey))) {
          await sendPushToRoles(["admin", "runner", "superadmin"], {
            title: "Unit Harus Segera Dikembalikan",
            body: `${d.vehicleName}${d.policeNumber ? ` (${d.policeNumber})` : ""} • ${d.renterName} jatuh tempo jam ${d.endTime || "09:00"}`,
            url: `/admin/agreement?edit=${encodeURIComponent(c.id)}`,
            tag: dueKey,
          });
          await markPushDispatched(dueKey);
          dispatchedCount++;
        }
      }
    }

    return NextResponse.json({ success: true, dispatchedCount });
  } catch (error) {
    console.error("GET /api/cron/notifications error:", error);
    return NextResponse.json({ error: "Cron notification failed" }, { status: 500 });
  }
}
