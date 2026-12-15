import fs from "fs";
import path from "path";
import prisma, { isDatabaseEnabled } from "./prisma";
import {
  generateContractId,
  RentalContractRecord,
  RentalFormData,
} from "./rental-agreement";

const LOCAL_STORE_PATH = path.join(process.cwd(), ".local-rental-contracts.json");
const globalForLocalContracts = globalThis as unknown as {
  __localRentalContracts?: RentalContractRecord[];
};

function readLocalContracts(): RentalContractRecord[] {
  try {
    if (fs.existsSync(LOCAL_STORE_PATH)) {
      const raw = fs.readFileSync(LOCAL_STORE_PATH, "utf8");
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        globalForLocalContracts.__localRentalContracts = parsed;
        return parsed;
      }
    }
  } catch {
    // Fallback to in-memory store on read-only serverless environments
  }
  return globalForLocalContracts.__localRentalContracts ?? [];
}

function writeLocalContracts(records: RentalContractRecord[]) {
  globalForLocalContracts.__localRentalContracts = records;
  try {
    fs.writeFileSync(LOCAL_STORE_PATH, JSON.stringify(records, null, 2), "utf8");
  } catch {
    // Read-only filesystem (e.g. Vercel serverless): keep in memory safely
  }
}

function matchesSearch(data: RentalFormData, search: string): boolean {
  if (!search) return true;
  const q = search.toLowerCase();
  return [
    data.renterName,
    data.vehicleName,
    data.policeNumber,
    data.invoiceNumber,
    data.phone,
  ]
    .filter(Boolean)
    .some((val) => String(val).toLowerCase().includes(q));
}

export async function getContractById(id: string): Promise<RentalContractRecord | null> {
  if (isDatabaseEnabled) {
    const row = await prisma.rentalContract.findUnique({ where: { id } });
    if (!row) return null;
    return {
      id: row.id,
      data: row.data as unknown as RentalFormData,
      createdAt:
        row.createdAt instanceof Date ? row.createdAt.toISOString() : String(row.createdAt),
      expiresAt:
        row.expiresAt instanceof Date
          ? row.expiresAt.toISOString()
          : row.expiresAt
            ? String(row.expiresAt)
            : null,
    };
  }

  const all = readLocalContracts();
  return all.find((r) => r.id === id) ?? null;
}

export async function listContracts(options: {
  search?: string;
  page?: number;
  limit?: number;
  all?: boolean;
}): Promise<{ list: RentalContractRecord[]; total: number }> {
  const search = (options.search ?? "").trim();
  const page = Math.max(1, options.page ?? 1);
  const limit = Math.max(1, options.limit ?? 10);

  let records: RentalContractRecord[];

  if (isDatabaseEnabled) {
    const rows = await prisma.rentalContract.findMany({
      orderBy: { createdAt: "desc" },
    });
    records = rows.map((row: any) => ({
      id: row.id,
      data: row.data as unknown as RentalFormData,
      createdAt:
        row.createdAt instanceof Date ? row.createdAt.toISOString() : String(row.createdAt),
      expiresAt:
        row.expiresAt instanceof Date
          ? row.expiresAt.toISOString()
          : row.expiresAt
            ? String(row.expiresAt)
            : null,
    }));
  } else {
    records = readLocalContracts().sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  }

  const filtered = search
    ? records.filter((r) => matchesSearch(r.data, search))
    : records;

  if (options.all) {
    return { list: filtered, total: filtered.length };
  }

  const offset = (page - 1) * limit;
  return {
    list: filtered.slice(offset, offset + limit),
    total: filtered.length,
  };
}

export async function createContract(
  data: RentalFormData
): Promise<RentalContractRecord> {
  let id = generateContractId();

  if (isDatabaseEnabled) {
    while (await prisma.rentalContract.findUnique({ where: { id } })) {
      id = generateContractId();
    }
    const created = await prisma.rentalContract.create({
      data: {
        id,
        data: data as any,
      },
    });
    return {
      id: created.id,
      data: created.data as unknown as RentalFormData,
      createdAt:
        created.createdAt instanceof Date
          ? created.createdAt.toISOString()
          : String(created.createdAt),
      expiresAt: null,
    };
  }

  const all = readLocalContracts();
  while (all.some((r) => r.id === id)) {
    id = generateContractId();
  }
  const record: RentalContractRecord = {
    id,
    data,
    createdAt: new Date().toISOString(),
    expiresAt: null,
  };
  all.unshift(record);
  writeLocalContracts(all);
  return record;
}

export async function updateContract(
  id: string,
  data: RentalFormData
): Promise<RentalContractRecord | null> {
  if (isDatabaseEnabled) {
    const existing = await prisma.rentalContract.findUnique({ where: { id } });
    if (!existing) return null;
    const updated = await prisma.rentalContract.update({
      where: { id },
      data: { data: data as any },
    });
    return {
      id: updated.id,
      data: updated.data as unknown as RentalFormData,
      createdAt:
        updated.createdAt instanceof Date
          ? updated.createdAt.toISOString()
          : String(updated.createdAt),
      expiresAt: null,
    };
  }

  const all = readLocalContracts();
  const idx = all.findIndex((r) => r.id === id);
  if (idx === -1) return null;
  all[idx] = { ...all[idx], data };
  writeLocalContracts(all);
  return all[idx];
}

export async function deleteContract(id: string): Promise<boolean> {
  if (isDatabaseEnabled) {
    const existing = await prisma.rentalContract.findUnique({ where: { id } });
    if (!existing) return false;
    await prisma.rentalContract.delete({ where: { id } });
    return true;
  }

  const all = readLocalContracts();
  const next = all.filter((r) => r.id !== id);
  if (next.length === all.length) return false;
  writeLocalContracts(next);
  return true;
}
