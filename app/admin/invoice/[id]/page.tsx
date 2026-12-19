import { prisma } from "@/lib/prisma";
import { listContracts } from "@/lib/rental-storage";
import { calculateLateFee } from "@/lib/rental-agreement";
import InvoiceDetailClient from "./page-client";
import { notFound } from "next/navigation";

export const dynamic = "force-dynamic";

export default async function InvoiceDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [invoice, contractsResult] = await Promise.all([
    prisma.invoice.findUnique({
      where: { id },
      include: {
        items: true,
        expenses: true,
      },
    }),
    listContracts({ all: true }).catch(() => ({ list: [], total: 0 })),
  ]);
  const contracts = contractsResult.list;

  if (!invoice) {
    notFound();
  }

  const items = Array.isArray(invoice.items) ? [...invoice.items] : [];
  const existingLateItem = items.find(
    (it: any) => it.type === "Denda" || it.itemType === "Denda"
  );

  const contract = contracts.find(
    (c) =>
      (c.data.invoiceId && c.data.invoiceId === invoice.id) ||
      (c.data.invoiceNumber && c.data.invoiceNumber === invoice.invoiceNumber) ||
      (c.data.renterName &&
        invoice.customerName &&
        c.data.renterName.trim().toLowerCase() === invoice.customerName.trim().toLowerCase() &&
        c.data.startDate &&
        invoice.notes &&
        invoice.notes.includes(c.data.startDate))
  );

  let syncedInvoice: any = {
    ...invoice,
    contractId: contract?.id || null,
    syncedLateFee: existingLateItem
      ? Number(existingLateItem.subtotal || existingLateItem.price || 0)
      : 0,
    pendingLateFee: 0,
    lateNote: "",
  };

  if (invoice.status !== "Cancelled" && !existingLateItem && contract && !contract.data.cancelled) {
    let pendingLateFee = 0;
    let lateNote = "";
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

    if (pendingLateFee > 0) {
      items.push({
        id: `pending-late-${invoice.id}`,
        invoiceId: invoice.id,
        type: "Denda",
        name: "Biaya Keterlambatan (Overtime)",
        description: lateNote || "Denda keterlambatan pengembalian unit",
        quantity: 1,
        price: pendingLateFee,
        subtotal: pendingLateFee,
      });
      const oldGrandTotal = Number(invoice.grandTotal || 0);
      const newSubtotal = Number(invoice.subtotal || 0) + pendingLateFee;
      const newGrandTotal = oldGrandTotal + pendingLateFee;
      const newNetProfit = Number(invoice.netProfit || 0) + pendingLateFee;
      const newRemaining = Number(invoice.remainingAmount || 0) + pendingLateFee;
      const wasPaidFull = Boolean(invoice.paidFull) || invoice.status === "Paid";
      const newStatus = invoice.status === "Paid" ? "DP" : invoice.status;

      syncedInvoice = {
        ...syncedInvoice,
        items,
        subtotal: newSubtotal,
        grandTotal: newGrandTotal,
        netProfit: newNetProfit,
        remainingAmount: newRemaining,
        paidFull: newRemaining === 0,
        status: newStatus,
        pendingLateFee,
        lateNote,
        ...(wasPaidFull && invoice.paymentType === "Full"
          ? {
              paymentType: "DP",
              dpAmount: oldGrandTotal,
              dpDate: invoice.invoiceDate,
            }
          : {}),
      };
    }
  }

  return <InvoiceDetailClient initialData={syncedInvoice} />;
}
