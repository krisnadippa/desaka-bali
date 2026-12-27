import fs from "fs";
import path from "path";
import prisma, { isDatabaseEnabled } from "./prisma";

export interface DestinationCityRecord {
  id: string;
  name: string;
  isActive: boolean;
  sortOrder: number;
}

const LOCAL_CITIES_PATH = path.join(process.cwd(), ".local-destination-cities.json");

const DEFAULT_CITIES: DestinationCityRecord[] = [
  { id: "city-bali", name: "Bali", isActive: true, sortOrder: 1 },
];

function readLocalCities(): DestinationCityRecord[] {
  try {
    if (fs.existsSync(LOCAL_CITIES_PATH)) {
      const parsed = JSON.parse(fs.readFileSync(LOCAL_CITIES_PATH, "utf8"));
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch {
    // ignore
  }
  return [...DEFAULT_CITIES];
}

function writeLocalCities(records: DestinationCityRecord[]) {
  try {
    fs.writeFileSync(LOCAL_CITIES_PATH, JSON.stringify(records, null, 2), "utf8");
  } catch {
    // ignore
  }
}

export async function listDestinationCities(options?: {
  activeOnly?: boolean;
}): Promise<DestinationCityRecord[]> {
  let rows: DestinationCityRecord[] = [];

  if (isDatabaseEnabled) {
    try {
      const delegate = (prisma as any).destinationCity;
      if (delegate?.findMany) {
        rows = await delegate.findMany({
          orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
        });
      } else {
        rows = await (prisma as any).$queryRawUnsafe(
          `SELECT "id", "name", "isActive", "sortOrder" FROM "DestinationCity" ORDER BY "sortOrder" ASC, "createdAt" ASC`
        );
      }

      if (!rows || rows.length === 0) {
        // Seed default "Bali" on first run
        const seeded = await createDestinationCity("Bali").catch(() => null);
        rows = seeded ? [seeded] : [...DEFAULT_CITIES];
      }
    } catch {
      rows = [...DEFAULT_CITIES];
    }
  } else {
    rows = readLocalCities();
  }

  if (options?.activeOnly) {
    return rows.filter((r) => r.isActive);
  }
  return rows;
}

export async function createDestinationCity(name: string): Promise<DestinationCityRecord> {
  const clean = name.trim();
  if (!clean) throw new Error("Nama kota/destinasi wajib diisi.");

  if (isDatabaseEnabled) {
    const delegate = (prisma as any).destinationCity;
    if (delegate?.upsert) {
      return await delegate.upsert({
        where: { name: clean },
        update: { isActive: true },
        create: { name: clean, isActive: true, sortOrder: 0 },
      });
    }
    const id = `city-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    await (prisma as any).$executeRawUnsafe(
      `INSERT INTO "DestinationCity" ("id", "name", "isActive", "sortOrder", "createdAt", "updatedAt")
       VALUES ($1, $2, true, 0, NOW(), NOW())
       ON CONFLICT ("name") DO UPDATE SET "isActive" = true, "updatedAt" = NOW()`,
      id,
      clean
    );
    const found: any[] = await (prisma as any).$queryRawUnsafe(
      `SELECT "id", "name", "isActive", "sortOrder" FROM "DestinationCity" WHERE "name" = $1 LIMIT 1`,
      clean
    );
    return found[0] || { id, name: clean, isActive: true, sortOrder: 0 };
  }

  const list = readLocalCities();
  const existing = list.find((c) => c.name.toLowerCase() === clean.toLowerCase());
  if (existing) {
    existing.isActive = true;
    writeLocalCities(list);
    return existing;
  }
  const created: DestinationCityRecord = {
    id: `city-${Date.now()}`,
    name: clean,
    isActive: true,
    sortOrder: list.length + 1,
  };
  list.push(created);
  writeLocalCities(list);
  return created;
}

export async function toggleDestinationCity(
  id: string,
  isActive: boolean
): Promise<DestinationCityRecord | null> {
  if (isDatabaseEnabled) {
    const delegate = (prisma as any).destinationCity;
    if (delegate?.update) {
      return await delegate.update({
        where: { id },
        data: { isActive },
      });
    }
    await (prisma as any).$executeRawUnsafe(
      `UPDATE "DestinationCity" SET "isActive" = $1, "updatedAt" = NOW() WHERE "id" = $2`,
      isActive,
      id
    );
    const found: any[] = await (prisma as any).$queryRawUnsafe(
      `SELECT "id", "name", "isActive", "sortOrder" FROM "DestinationCity" WHERE "id" = $1 LIMIT 1`,
      id
    );
    return found[0] || null;
  }

  const list = readLocalCities();
  const item = list.find((c) => c.id === id);
  if (!item) return null;
  item.isActive = isActive;
  writeLocalCities(list);
  return item;
}

export async function deleteDestinationCity(id: string): Promise<boolean> {
  if (isDatabaseEnabled) {
    const delegate = (prisma as any).destinationCity;
    if (delegate?.delete) {
      await delegate.delete({ where: { id } });
      return true;
    }
    await (prisma as any).$executeRawUnsafe(
      `DELETE FROM "DestinationCity" WHERE "id" = $1`,
      id
    );
    return true;
  }

  const list = readLocalCities();
  const next = list.filter((c) => c.id !== id);
  if (next.length === list.length) return false;
  writeLocalCities(next);
  return true;
}
