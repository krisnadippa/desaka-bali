import fs from "fs";
import path from "path";
import * as webpush from "web-push";
import prisma, { isDatabaseEnabled } from "./prisma";

export interface PushPayload {
  title: string;
  body: string;
  url?: string;
  tag?: string;
}

export interface StoredSubscription {
  id?: string;
  endpoint: string;
  p256dh: string;
  auth: string;
  userEmail?: string | null;
  userRole: string;
}

const LOCAL_SUBS_PATH = path.join(process.cwd(), ".local-push-subs.json");
const LOCAL_DISPATCH_PATH = path.join(process.cwd(), ".local-push-dispatch.json");

function getVapidConfig() {
  const publicKey = (process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || "").trim();
  const privateKey = (process.env.VAPID_PRIVATE_KEY || "").trim();
  const subject = (process.env.VAPID_SUBJECT || "mailto:admin@desakabali.com").trim();
  if (!publicKey || !privateKey) return null;
  webpush.setVapidDetails(subject, publicKey, privateKey);
  return { publicKey, privateKey, subject };
}

function readLocalSubs(): StoredSubscription[] {
  try {
    if (fs.existsSync(LOCAL_SUBS_PATH)) {
      const parsed = JSON.parse(fs.readFileSync(LOCAL_SUBS_PATH, "utf8"));
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // ignore
  }
  return [];
}

function writeLocalSubs(subs: StoredSubscription[]) {
  try {
    fs.writeFileSync(LOCAL_SUBS_PATH, JSON.stringify(subs, null, 2), "utf8");
  } catch {
    // ignore
  }
}

function readLocalDispatch(): Record<string, string> {
  try {
    if (fs.existsSync(LOCAL_DISPATCH_PATH)) {
      const parsed = JSON.parse(fs.readFileSync(LOCAL_DISPATCH_PATH, "utf8"));
      if (parsed && typeof parsed === "object") return parsed;
    }
  } catch {
    // ignore
  }
  return {};
}

function writeLocalDispatch(map: Record<string, string>) {
  try {
    fs.writeFileSync(LOCAL_DISPATCH_PATH, JSON.stringify(map, null, 2), "utf8");
  } catch {
    // ignore
  }
}

export async function savePushSubscription(sub: StoredSubscription): Promise<void> {
  const role = (sub.userRole || "admin").toLowerCase();
  if (isDatabaseEnabled) {
    const delegate = (prisma as any).pushSubscription;
    if (delegate?.upsert) {
      await delegate.upsert({
        where: { endpoint: sub.endpoint },
        update: {
          p256dh: sub.p256dh,
          auth: sub.auth,
          userEmail: sub.userEmail || null,
          userRole: role,
        },
        create: {
          endpoint: sub.endpoint,
          p256dh: sub.p256dh,
          auth: sub.auth,
          userEmail: sub.userEmail || null,
          userRole: role,
        },
      });
    } else {
      const id = `sub-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      await (prisma as any).$executeRawUnsafe(
        `INSERT INTO "PushSubscription" ("id", "endpoint", "p256dh", "auth", "userEmail", "userRole", "createdAt", "updatedAt")
         VALUES ($1, $2, $3, $4, $5, $6, NOW(), NOW())
         ON CONFLICT ("endpoint") DO UPDATE SET "p256dh" = $3, "auth" = $4, "userEmail" = $5, "userRole" = $6, "updatedAt" = NOW()`,
        id,
        sub.endpoint,
        sub.p256dh,
        sub.auth,
        sub.userEmail || null,
        role
      );
    }
    return;
  }

  const list = readLocalSubs().filter((s) => s.endpoint !== sub.endpoint);
  list.unshift({ ...sub, userRole: role });
  writeLocalSubs(list);
}

export async function removePushSubscription(endpoint: string): Promise<void> {
  if (!endpoint) return;
  if (isDatabaseEnabled) {
    try {
      const delegate = (prisma as any).pushSubscription;
      if (delegate?.deleteMany) {
        await delegate.deleteMany({ where: { endpoint } });
      } else {
        await (prisma as any).$executeRawUnsafe(
          `DELETE FROM "PushSubscription" WHERE "endpoint" = $1`,
          endpoint
        );
      }
    } catch {
      // ignore
    }
    return;
  }
  const next = readLocalSubs().filter((s) => s.endpoint !== endpoint);
  writeLocalSubs(next);
}

export async function listSubscriptionsByRoles(roles?: string[]): Promise<StoredSubscription[]> {
  let rows: StoredSubscription[] = [];
  if (isDatabaseEnabled) {
    const delegate = (prisma as any).pushSubscription;
    rows = delegate?.findMany
      ? await delegate.findMany()
      : await (prisma as any).$queryRawUnsafe(
          `SELECT "id", "endpoint", "p256dh", "auth", "userEmail", "userRole" FROM "PushSubscription"`
        );
  } else {
    rows = readLocalSubs();
  }

  if (!roles || roles.length === 0) return rows;
  const normalized = roles.map((r) => r.toLowerCase());
  return rows.filter((r) => normalized.includes((r.userRole || "admin").toLowerCase()));
}

export async function sendPushToRoles(
  roles: string[],
  payload: PushPayload
): Promise<{ sent: number; failed: number }> {
  const vapid = getVapidConfig();
  if (!vapid) return { sent: 0, failed: 0 };

  const subs = await listSubscriptionsByRoles(roles);
  if (subs.length === 0) return { sent: 0, failed: 0 };

  let sent = 0;
  let failed = 0;

  await Promise.all(
    subs.map(async (sub) => {
      try {
        await webpush.sendNotification(
          {
            endpoint: sub.endpoint,
            keys: { p256dh: sub.p256dh, auth: sub.auth },
          },
          JSON.stringify(payload)
        );
        sent++;
      } catch (err: any) {
        failed++;
        console.error(
          "webpush.sendNotification error:",
          err?.statusCode,
          err?.body || err?.message || err
        );
        if (err?.statusCode === 410) {
          await removePushSubscription(sub.endpoint);
        }
      }
    })
  );

  return { sent, failed };
}

export async function hasPushBeenDispatched(key: string): Promise<boolean> {
  if (isDatabaseEnabled) {
    try {
      const delegate = (prisma as any).pushDispatchLog;
      if (delegate?.findUnique) {
        const row = await delegate.findUnique({ where: { key } });
        return Boolean(row);
      }
      const rows: any[] = await (prisma as any).$queryRawUnsafe(
        `SELECT "key" FROM "PushDispatchLog" WHERE "key" = $1 LIMIT 1`,
        key
      );
      return rows.length > 0;
    } catch {
      return false;
    }
  }
  const map = readLocalDispatch();
  return Boolean(map[key]);
}

export async function markPushDispatched(key: string): Promise<void> {
  if (isDatabaseEnabled) {
    try {
      const delegate = (prisma as any).pushDispatchLog;
      if (delegate?.upsert) {
        await delegate.upsert({
          where: { key },
          update: { sentAt: new Date() },
          create: { key },
        });
      } else {
        await (prisma as any).$executeRawUnsafe(
          `INSERT INTO "PushDispatchLog" ("key", "sentAt") VALUES ($1, NOW()) ON CONFLICT ("key") DO UPDATE SET "sentAt" = NOW()`,
          key
        );
      }
    } catch {
      // ignore
    }
    return;
  }
  const map = readLocalDispatch();
  map[key] = new Date().toISOString();
  writeLocalDispatch(map);
}
