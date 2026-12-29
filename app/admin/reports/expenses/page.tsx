import { prisma } from "@/lib/prisma";
import { parseVehicleMeta } from "@/lib/vehicle-meta";
import ExpensesClient from "./ExpensesClient";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Input Pengeluaran | Desaka Admin",
  description: "Input pengeluaran gaji, angsuran, sparepart/service, dan biaya operasional Desaka.",
};

export default async function ReportExpensesPage() {
  const [vehiclesRaw, operationalExpenses] = await Promise.all([
    prisma.vehicle.findMany({
      orderBy: { name: "asc" },
      select: { id: true, name: true, type: true, priceSettings: true },
    }),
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

  return (
    <ExpensesClient
      vehicles={vehicles}
      initialExpenses={operationalExpenses}
    />
  );
}
