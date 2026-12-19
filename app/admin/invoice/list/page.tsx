import { prisma } from "@/lib/prisma";
import { listContracts } from "@/lib/rental-storage";
import { calculateLateFee } from "@/lib/rental-agreement";
import InvoiceListClient from "./page-client";

export const dynamic = "force-dynamic"; // sync local invoices

export default async function InvoiceListPage() {
  const [invoices, contractsResult] = await Promise.all([
    prisma.invoice.findMany({
      orderBy: { createdAt: "desc" },
      include: {
        items: true,
        expenses: true,
      },
    }),
    listContracts({ all: true }).catch(() => ({ list: [], total: 0 })),
  ]);
  const contracts = contractsResult.list;

  const enrichedInvoices = invoices.map((inv: any) => {
    const items = Array.isArray(inv.items) ? inv.items : [];
    const existingLateItem = items.find(
      (it: any) => it.type === "Denda" || it.itemType === "Denda"
    );
    const syncedLateFee = existingLateItem
      ? Number(existingLateItem.subtotal || existingLateItem.price || 0)
      : 0;

    let pendingLateFee = 0;
    let lateNote = "";

    if (inv.status !== "Cancelled" && !existingLateItem) {
      const contract = contracts.find(
        (c) =>
          (c.data.invoiceId && c.data.invoiceId === inv.id) ||
          (c.data.invoiceNumber && c.data.invoiceNumber === inv.invoiceNumber)
      );
      if (contract && !contract.data.cancelled) {
        if (!contract.data.returned) {
          const calc = calculateLateFee(
            contract.data.endDate,
            contract.data.endTime,
            Number(contract.data.dailyRate) || 0
          );
          pendingLateFee = Math.max(
            Number(contract.data.lateFee || 0),
            calc.isOverdue ? calc.suggestedFee : 0
          );
          lateNote = calc.breakdownText || contract.data.lateNote || "";
        } else {
          pendingLateFee = Number(contract.data.lateFee || 0);
          lateNote = contract.data.lateNote || "";
        }
      }
    }

    return {
      ...inv,
      pendingLateFee,
      syncedLateFee,
      lateNote,
    };
  });

  return <InvoiceListClient initialData={enrichedInvoices} />;
}
