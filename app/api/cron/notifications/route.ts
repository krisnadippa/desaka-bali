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
    const contractInvSet = new Set<string>();

    const sendDeliveryReminder = async ({
      dedupId,
      vehicleName,
      plate,
      customerName,
      startTime,
      location,
      url,
      diffMins,
    }: {
      dedupId: string;
      vehicleName: string;
      plate?: string;
      customerName: string;
      startTime: string;
      location: string;
      url: string;
      diffMins: number;
    }) => {
      const plateText = plate ? ` (${plate})` : "";
      // H-1 jam (31 s/d 60 menit sebelum pengantaran)
      if (diffMins <= 60 && diffMins > 30) {
        const key60 = `deliver-h60:${dedupId}:${today}`;
        if (!(await hasPushBeenDispatched(key60))) {
          await sendPushToRoles(["admin", "runner", "superadmin"], {
            title: "Pengingat Antar H-1 Jam",
            body: `${vehicleName}${plateText} • ${customerName} jam ${startTime} (${location})`,
            url,
            tag: key60,
          });
          await markPushDispatched(key60);
          dispatchedCount++;
        }
      }
      // H-30 menit (30 menit sebelum s/d 15 menit melewati jam antar)
      if (diffMins <= 30 && diffMins >= -15) {
        const key30 = `deliver-h30:${dedupId}:${today}`;
        if (!(await hasPushBeenDispatched(key30))) {
          await sendPushToRoles(["admin", "runner", "superadmin"], {
            title: "Pengingat Antar H-30 Menit!",
            body: `Segera antar ${vehicleName}${plateText} untuk ${customerName} jam ${startTime} (${location})`,
            url,
            tag: key30,
          });
          await markPushDispatched(key30);
          dispatchedCount++;
        }
      }
    };

    // 1a. Pengantaran unit dari Agreement/Contract hari ini (belum ditandatangani / belum dikirim)
    for (const c of contracts) {
      const d = c.data;
      if (d.invoiceNumber) {
        contractInvSet.add(d.invoiceNumber.toLowerCase());
      }
      if (d.cancelled || d.returned || d.startDate !== today) continue;
      if (d.signatureRenter && String(d.signatureRenter).trim()) continue;
      const startTime = d.startTime || "09:00";
      const pickupMs = toBaliMs(d.startDate, startTime);
      if (Number.isNaN(pickupMs)) continue;
      const diffMins = Math.round((pickupMs - nowMs) / 60000);
      await sendDeliveryReminder({
        dedupId: `agr-${c.id}`,
        vehicleName: d.vehicleName || "Kendaraan",
        plate: d.policeNumber || "",
        customerName: d.renterName || "Customer",
        startTime,
        location: d.deliveryLocation || d.address || "Sesuai kesepakatan",
        url: "/admin/agreement/schedule",
        diffMins,
      });
    }

    // 1b. Pengantaran unit dari Booking Approved hari ini (yang belum punya Agreement)
    for (const b of bookings) {
      if (b.status !== "Approved" || b.startDate !== today) continue;
      if (b.invoiceNumber && contractInvSet.has(b.invoiceNumber.toLowerCase())) continue;
      const startTime = b.pickupTime || "09:00";
      const pickupMs = toBaliMs(b.startDate, startTime);
      if (Number.isNaN(pickupMs)) continue;
      const diffMins = Math.round((pickupMs - nowMs) / 60000);
      await sendDeliveryReminder({
        dedupId: `bk-${b.id}`,
        vehicleName: b.vehicleName || "Kendaraan",
        customerName: b.customerName || "Customer",
        startTime,
        location: b.deliveryLocation || "Sesuai kesepakatan",
        url: "/admin/bookings/schedule",
        diffMins,
      });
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
