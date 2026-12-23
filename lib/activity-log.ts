import fs from "fs";
import path from "path";
import { auth } from "@/auth";
import prisma, { isDatabaseEnabled } from "./prisma";

export interface ActivityLogRecord {
  id: string;
  actorName: string;
  actorEmail: string | null;
  actorRole: string;
  action: string;
  module: string;
  detail: string;
  targetId: string | null;
  createdAt: string;
}

const LOCAL_LOGS_PATH = path.join(process.cwd(), ".local-activity-logs.json");
const MAX_LOCAL_LOGS = 500;

function readLocalLogs(): ActivityLogRecord[] {
  try {
    if (fs.existsSync(LOCAL_LOGS_PATH)) {
      const raw = fs.readFileSync(LOCAL_LOGS_PATH, "utf8");
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // ignore
  }
  return [];
}

function writeLocalLogs(records: ActivityLogRecord[]) {
  try {
    fs.writeFileSync(
      LOCAL_LOGS_PATH,
      JSON.stringify(records.slice(0, MAX_LOCAL_LOGS), null, 2),
      "utf8"
    );
  } catch {
    // ignore read-only fs
  }
}

export async function logActivity(input: {
  actor?: { name?: string | null; email?: string | null; role?: string | null } | null;
  action: string;
  module: string;
  detail: string;
  targetId?: string | null;
}): Promise<void> {
  try {
    let actor = input.actor;
    if (!actor) {
      try {
        const session = await auth();
        actor = session?.user as any;
      } catch {
        actor = null;
      }
    }

    const actorName = String(actor?.name || actor?.email || "Staff").trim();
    const actorEmail = actor?.email ? String(actor.email).trim() : null;
    const actorRole = String(actor?.role || "admin").toLowerCase();

    if (actorRole === "superadmin" || actorRole === "super_admin") {
      return;
    }

    if (isDatabaseEnabled) {
      const delegate = (prisma as any).activityLog;
      if (delegate?.create) {
        await delegate.create({
          data: {
            actorName,
            actorEmail,
            actorRole,
            action: input.action,
            module: input.module,
            detail: input.detail,
            targetId: input.targetId || null,
          },
        });
      } else {
        const id = `act-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
        await (prisma as any).$executeRawUnsafe(
          `INSERT INTO "ActivityLog" ("id", "actorName", "actorEmail", "actorRole", "action", "module", "detail", "targetId", "createdAt") VALUES ($1, $2, $3, $4, $5, $6, $7, $8, NOW())`,
          id,
          actorName,
          actorEmail,
          actorRole,
          input.action,
          input.module,
          input.detail,
          input.targetId || null
        );
      }
      return;
    }

    const record: ActivityLogRecord = {
      id: `act-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      actorName,
      actorEmail,
      actorRole,
      action: input.action,
      module: input.module,
      detail: input.detail,
      targetId: input.targetId || null,
      createdAt: new Date().toISOString(),
    };
    const list = readLocalLogs();
    list.unshift(record);
    writeLocalLogs(list);
  } catch (err) {
    console.error("logActivity error:", err);
  }
}

export async function listActivityLogs(options?: {
  role?: string;
  module?: string;
  search?: string;
  limit?: number;
}): Promise<ActivityLogRecord[]> {
  const limit = Math.min(500, Math.max(1, options?.limit ?? 200));
  const roleFilter = (options?.role || "").trim().toLowerCase();
  const moduleFilter = (options?.module || "").trim();
  const q = (options?.search || "").trim().toLowerCase();

  let rows: ActivityLogRecord[] = [];

  if (isDatabaseEnabled) {
    const delegate = (prisma as any).activityLog;
    const dbRows: any[] = delegate?.findMany
      ? await delegate.findMany({
          orderBy: { createdAt: "desc" },
          take: limit,
        })
      : await (prisma as any).$queryRawUnsafe(
          `SELECT "id", "actorName", "actorEmail", "actorRole", "action", "module", "detail", "targetId", "createdAt" FROM "ActivityLog" ORDER BY "createdAt" DESC LIMIT $1`,
          limit
        );
    rows = (dbRows || []).map((r: any) => ({
      ...r,
      createdAt: r.createdAt instanceof Date ? r.createdAt.toISOString() : String(r.createdAt),
    }));
  } else {
    rows = readLocalLogs().slice(0, limit);
  }

  return rows.filter((item) => {
    const itemRole = (item.actorRole || "").toLowerCase();
    if (itemRole === "superadmin" || itemRole === "super_admin") {
      return false;
    }
    if (roleFilter && roleFilter !== "all" && itemRole !== roleFilter) {
      return false;
    }
    if (moduleFilter && moduleFilter !== "All" && item.module !== moduleFilter) {
      return false;
    }
    if (!q) return true;
    return [item.actorName, item.actorEmail, item.action, item.module, item.detail]
      .filter(Boolean)
      .some((v) => String(v).toLowerCase().includes(q));
  });
}
