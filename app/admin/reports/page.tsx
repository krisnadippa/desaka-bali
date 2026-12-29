import { Suspense } from "react";
import { prisma } from "@/lib/prisma";
import { listContracts } from "@/lib/rental-storage";
import { parseVehicleMeta } from "@/lib/vehicle-meta";
import ReportsClient from "./page-client";

export const dynamic = "force-dynamic"; // sync local invoices

export default async function ReportsPage() {
  const [invoices, vehiclesRaw, contractsRes, operationalExpenses] = await Promise.all([
    prisma.invoice.findMany({
      orderBy: { createdAt: "desc" },
      include: { items: true, expenses: true },
    }),
    prisma.vehicle.findMany({
      orderBy: { name: "asc" },
      select: { id: true, name: true, type: true, priceSettings: true },
    }),
    listContracts({ all: true }),
    (prisma as any).operationalExpense
      ? (prisma as any).operationalExpense.findMany({
          orderBy: [{ date: "desc" }, { createdAt: "desc" }],
        })
      : prisma.$queryRaw`
          SELECT * FROM "OperationalExpense"
          ORDER BY "date" DESC, "createdAt" DESC
        `,
  ]);

  const vehicles = vehiclesRaw.map((v: any) => ({
    id: v.id,
    name: v.name,
    type: v.type,
    plateNumbers: parseVehicleMeta(v.priceSettings).plateNumbers,
  }));

  const plateByInvoiceMap: Record<string, string> = {};
  for (const c of contractsRes.list) {
    const plate = (c.data.policeNumber || "").trim();
    if (!plate) continue;
    if (c.data.invoiceId) plateByInvoiceMap[c.data.invoiceId] = plate;
    if (c.data.invoiceNumber) plateByInvoiceMap[c.data.invoiceNumber] = plate;
  }

  return (
    <Suspense fallback={<div className="p-6 text-sm text-slate-500">Memuat laporan...</div>}>
      <ReportsClient
        initialInvoices={invoices}
        vehicles={vehicles}
        plateByInvoiceMap={plateByInvoiceMap}
        initialOperationalExpenses={operationalExpenses}
      />
    </Suspense>
  );
}
