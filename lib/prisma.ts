import { PrismaClient } from '@prisma/client';
import {
  dummyAccommodations,
  dummyBundles,
  dummyCustomers,
  dummyGallery,
  dummyInvoices,
  dummyMice,
  dummyTourPackages,
  dummyVehicles,
  dummyWifis,
} from './admin-data';

const globalForPrisma = global as unknown as {
  prisma: PrismaClient;
  mockStore: Record<string, any[]>;
};

export const isDatabaseEnabled =
  Boolean(process.env.DATABASE_URL?.trim()) && process.env.DISABLE_DB !== 'true';

function createMockStore(): Record<string, any[]> {
  return {
    accommodation: [...dummyAccommodations],
    bundle: [...dummyBundles],
    customer: [...dummyCustomers],
    expense: [],
    galleryItem: [...dummyGallery],
    invoice: [...dummyInvoices],
    invoiceItem: [],
    mice: [...dummyMice],
    rentalContract: [],
    tourPackage: [...dummyTourPackages],
    user: [
      {
        id: 'local-admin-1',
        email: 'desaka@gmail.com',
        name: 'Admin Desaka',
        password:
          '$2b$10$9O5I3uHnFobSeL.Uq23agOoak0rQ7ixRWNJPuW4YLP9BpMRCqI/vW',
        role: 'admin',
      },
      {
        id: 'local-superadmin-1',
        email: 'superadmin@gmail.com',
        name: 'Super Admin Desaka',
        password:
          '$2b$10$9O5I3uHnFobSeL.Uq23agOoak0rQ7ixRWNJPuW4YLP9BpMRCqI/vW',
        role: 'superadmin',
      },
      {
        id: 'local-runner-1',
        email: 'runner@gmail.com',
        name: 'Runner Desaka',
        password:
          '$2b$10$9O5I3uHnFobSeL.Uq23agOoak0rQ7ixRWNJPuW4YLP9BpMRCqI/vW',
        role: 'runner',
      },
    ],
    vehicle: [...dummyVehicles],
    wifi: [...dummyWifis],
  };
}

function matchesWhere(item: Record<string, any>, where?: Record<string, any>): boolean {
  if (!where) return true;
  return Object.entries(where).every(([key, value]) => {
    if (value === undefined) return true;
    if (value !== null && typeof value === 'object' && 'in' in value && Array.isArray(value.in)) {
      return value.in.includes(item[key]);
    }
    return item[key] === value;
  });
}

function createMockDelegate(store: Record<string, any[]>, model: string) {
  const getItems = () => {
    if (!store[model]) store[model] = [];
    return store[model];
  };

  return {
    async findMany(args?: {
      where?: Record<string, any>;
      take?: number;
      orderBy?: Record<string, 'asc' | 'desc'>;
    }) {
      let rows = getItems().filter((item) => matchesWhere(item, args?.where));
      if (args?.orderBy) {
        const [field, dir] = Object.entries(args.orderBy)[0] || [];
        if (field) {
          rows = [...rows].sort((a, b) => {
            const va = a[field] ? new Date(a[field]).getTime() || String(a[field]) : 0;
            const vb = b[field] ? new Date(b[field]).getTime() || String(b[field]) : 0;
            if (va < vb) return dir === 'desc' ? 1 : -1;
            if (va > vb) return dir === 'desc' ? -1 : 1;
            return 0;
          });
        }
      }
      if (typeof args?.take === 'number') {
        rows = rows.slice(0, args.take);
      }
      return rows;
    },
    async findUnique(args?: { where?: Record<string, any> }) {
      return getItems().find((item) => matchesWhere(item, args?.where)) ?? null;
    },
    async findFirst(args?: { where?: Record<string, any> }) {
      return getItems().find((item) => matchesWhere(item, args?.where)) ?? null;
    },
    async count(args?: { where?: Record<string, any> }) {
      return getItems().filter((item) => matchesWhere(item, args?.where)).length;
    },
    async create(args: { data: Record<string, any> }) {
      const items = getItems();
      const normalizedData = { ...args.data };
      if (normalizedData.items && Array.isArray(normalizedData.items.create)) {
        normalizedData.items = normalizedData.items.create;
      }
      const nowIso = new Date().toISOString();
      const record = {
        id: normalizedData.id ?? `local-${Date.now()}`,
        createdAt: normalizedData.createdAt ?? nowIso,
        updatedAt: normalizedData.updatedAt ?? nowIso,
        ...normalizedData,
      };
      items.unshift(record);
      return record;
    },
    async update(args: { where: Record<string, any>; data: Record<string, any> }) {
      const items = getItems();
      const index = items.findIndex((item) => matchesWhere(item, args.where));
      const normalizedData = { ...args.data };
      if (normalizedData.items && Array.isArray(normalizedData.items.create)) {
        normalizedData.items = normalizedData.items.create;
      }
      if (index === -1) return { ...args.where, ...normalizedData };
      items[index] = { ...items[index], ...normalizedData };
      return items[index];
    },
    async upsert(args: {
      where: Record<string, any>;
      update: Record<string, any>;
      create: Record<string, any>;
    }) {
      const items = getItems();
      const index = items.findIndex((item) => matchesWhere(item, args.where));
      if (index !== -1) {
        items[index] = { ...items[index], ...args.update };
        return items[index];
      }
      const record = { id: args.create.id ?? `local-${Date.now()}`, ...args.create };
      items.push(record);
      return record;
    },
    async delete(args: { where: Record<string, any> }) {
      const items = getItems();
      const index = items.findIndex((item) => matchesWhere(item, args.where));
      if (index === -1) return null;
      const [removed] = items.splice(index, 1);
      return removed;
    },
    async deleteMany(args?: { where?: Record<string, any> }) {
      const items = getItems();
      const before = items.length;
      store[model] = args?.where
        ? items.filter((item) => !matchesWhere(item, args.where))
        : [];
      return { count: before - store[model].length };
    },
  };
}

function createMockPrismaClient(): PrismaClient {
  const defaults = createMockStore();
  if (!globalForPrisma.mockStore) {
    globalForPrisma.mockStore = defaults;
  } else {
    const existingUsers = globalForPrisma.mockStore.user ?? [];
    const existingEmails = new Set(existingUsers.map((u: any) => u.email));
    for (const defUser of defaults.user) {
      if (!existingEmails.has(defUser.email)) {
        existingUsers.push(defUser);
      }
    }
    globalForPrisma.mockStore.user = existingUsers;
  }
  const store = globalForPrisma.mockStore;

  return new Proxy(
    {
      $connect: async () => {},
      $disconnect: async () => {},
      $transaction: async (input: any) => (typeof input === 'function' ? input(prisma) : Promise.all(input)),
    },
    {
      get(target, prop: string) {
        if (prop in target) {
          return target[prop as keyof typeof target];
        }
        return createMockDelegate(store, prop);
      },
    }
  ) as unknown as PrismaClient;
}

export const prisma: PrismaClient = isDatabaseEnabled
  ? globalForPrisma.prisma ||
    new PrismaClient({
      datasources: {
        db: {
          url: process.env.DATABASE_URL,
        },
      },
    })
  : createMockPrismaClient();

if (isDatabaseEnabled && process.env.NODE_ENV !== 'production') {
  globalForPrisma.prisma = prisma;
}

export default prisma;
