"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { PlusCircle as Plus, Trash2 as Trash, Eye as View, Download as Dl, Save as Sv, CreditCard as Cc, DollarSign as Ds, Copy, AlertTriangle, FileSignature } from "lucide-react";
import { Input, Select, Textarea, CurrencyInput } from "@/components/admin/FormFields";
import Button from "@/components/admin/Button";
import Modal from "@/components/admin/Modal";
import StatusModal from "@/components/admin/StatusModal";
import InvoicePrint from "@/components/admin/InvoicePrint";
import { InvoiceItem, ItemType, PaymentMethod, PaymentType, Invoice, formatRupiah, formatCurrency } from "@/lib/admin-data";
import {
  add12HoursToTime,
  computeBookingOvertimeFee,
  computeServiceDays,
  extractDriverModeFromDescription,
  extractPlateFromDescription,
  upsertDriverModeInDescription,
  upsertPlateInDescription,
  type VehicleServiceMode,
} from "@/lib/vehicle-meta";
import DatePickerField from "@/components/DatePickerField";
import { type BookedDateRange, getMinRemainingWithTime } from "@/lib/rental-availability";
import { saveInvoice, getInvoiceById } from "../../actions";
import { useRouter } from "next/navigation";

const currencyOptions = [
  { value: "IDR", label: "IDR (Rp)" },
  { value: "USD", label: "USD ($)" },
  { value: "EUR", label: "EUR (€)" },
  { value: "AUD", label: "AUD ($)" },
  { value: "SGD", label: "SGD ($)" },
  { value: "MYR", label: "MYR (RM)" },
];

function generateId() { return Math.random().toString(36).slice(2, 9); }

const currentYear = new Date().getFullYear();

function generateInvoiceNumber() {
  const now = new Date();
  const dateStr = now.toISOString().slice(0, 10).replace(/-/g, "").slice(2); // 260515
  const seq = String(Math.floor(Math.random() * 900) + 100);
  return `INV-${dateStr}-${seq}`;
}

const itemTypeOptions = [
  { value: "Paket Tour", label: "Tour Package" },
  { value: "Akomodasi", label: "Accommodation" },
  { value: "Kendaraan", label: "Vehicle" },
  { value: "Denda", label: "Late Fee (Denda)" },
  { value: "Custom", label: "Custom" },
];

const statusOptions = [
  { value: "Draft", label: "Draft" },
  { value: "Pending", label: "Pending" },
  { value: "DP", label: "DP (Down Payment)" },
  { value: "Paid", label: "Paid" },
  { value: "Cancelled", label: "Cancelled" },
];

const paymentOptions: { value: PaymentMethod; label: string }[] = [
  { value: "Cash", label: "Cash" },
  { value: "Bank Transfer", label: "Bank Transfer" },
  { value: "Credit Card", label: "Credit Card" },
  { value: "E-Wallet", label: "E-Wallet" },
];

export interface CatalogOption {
  id: string;
  name: string;
  description: string;
  price: number;
  selfDrivePrice?: number;
  withDriverPrice?: number;
  plateNumbers?: string[];
  monthlyPrice?: number;
  totalUnits?: number;
  bookedRanges?: BookedDateRange[];
}

const catalogLabelByType: Partial<Record<ItemType, string>> = {
  "Paket Tour": "Choose Tour Package",
  "Akomodasi": "Choose Accommodation",
  "Kendaraan": "Choose Vehicle",
};

export default function InvoiceForm({
  editId,
  duplicateId,
  packageOptions = [],
  accommodationOptions = [],
  vehicleOptions = [],
}: {
  editId: string | null;
  duplicateId?: string | null;
  packageOptions?: CatalogOption[];
  accommodationOptions?: CatalogOption[];
  vehicleOptions?: CatalogOption[];
}) {
  const router = useRouter();

  const catalogByType: Partial<Record<ItemType, CatalogOption[]>> = {
    "Paket Tour": packageOptions,
    "Akomodasi": accommodationOptions,
    "Kendaraan": vehicleOptions,
  };

  const [invoiceId, setInvoiceId] = useState<string>("new");
  const [invoiceNumber, setInvoiceNumber] = useState(generateInvoiceNumber());
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");
  const [invoiceDate, setInvoiceDate] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [status, setStatus] = useState<Invoice["status"]>("Pending");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("Bank Transfer");
  const [paymentType, setPaymentType] = useState<PaymentType>("Full");
  const [dpAmount, setDpAmount] = useState(0);
  const [dpDate, setDpDate] = useState("");
  const [notes, setNotes] = useState("");
  const [deliveryLocation, setDeliveryLocation] = useState("");
  const [mapsUrl, setMapsUrl] = useState("");
  const [rentalStartDate, setRentalStartDate] = useState("");
  const [rentalEndDate, setRentalEndDate] = useState("");
  const [pickupTime, setPickupTime] = useState("09:00");
  const [returnTime, setReturnTime] = useState("09:00");
  const [items, setItems] = useState<InvoiceItem[]>([
    { id: generateId(), type: "Paket Tour", name: "", description: "", quantity: 1, price: 0, subtotal: 0 },
  ]);
  const [discount, setDiscount] = useState(0);
  const [deliveryFee, setDeliveryFee] = useState(0);
  const [tax, setTax] = useState(0);
  const [currency, setCurrency] = useState("IDR");
  const [statusModal, setStatusModal] = useState<{
    isOpen: boolean;
    type: "success" | "error";
    title: string;
    message: string;
  }>({ isOpen: false, type: "success", title: "", message: "" });
  const [previewOpen, setPreviewOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [loadingPDF, setLoadingPDF] = useState(false);
  const [vehiclePromptId, setVehiclePromptId] = useState<string | null>(null);
  const [pendingLateFee, setPendingLateFee] = useState(0);
  const [lateNote, setLateNote] = useState("");
  const [contractId, setContractId] = useState<string | null>(null);

  useEffect(() => {
    const today = new Date().toISOString().split("T")[0];
    const tomorrowObj = new Date();
    tomorrowObj.setDate(tomorrowObj.getDate() + 1);
    const tomorrow = tomorrowObj.toISOString().split("T")[0];
    setInvoiceDate(today);
    setDpDate(today);
    setRentalStartDate(today);
    setRentalEndDate(tomorrow);

    if (editId) {
      const loadInvoice = async () => {
        const inv = await getInvoiceById(editId);
        if (inv) {
          setInvoiceId(inv.id);
          setInvoiceNumber(inv.invoiceNumber);
          setCustomerName(inv.customerName);
          setCustomerPhone(inv.customerPhone || "");
          setCustomerEmail(inv.customerEmail || "");
          setInvoiceDate(inv.invoiceDate ? new Date(inv.invoiceDate).toISOString().split("T")[0] : today);
          setDueDate(inv.dueDate ? new Date(inv.dueDate).toISOString().split("T")[0] : "");
          setStatus(inv.status as any);
          setPaymentMethod(inv.paymentMethod as any);
          setPaymentType(inv.paymentType as any);
          setDpAmount(inv.dpAmount);
          setDpDate(inv.dpDate ? new Date(inv.dpDate).toISOString().split("T")[0] : today);
          setNotes(inv.notes || "");
          setDeliveryLocation((inv as any).deliveryLocation || "");
          setMapsUrl((inv as any).mapsUrl || "");
          setRentalStartDate((inv as any).rentalStartDate || (inv.invoiceDate ? new Date(inv.invoiceDate).toISOString().split("T")[0] : today));
          setRentalEndDate((inv as any).rentalEndDate || (inv.dueDate ? new Date(inv.dueDate).toISOString().split("T")[0] : tomorrow));
          setPickupTime((inv as any).pickupTime || "09:00");
          setReturnTime((inv as any).returnTime || "09:00");
          if (inv.items && inv.items.length > 0) {
            const ongkirTotal = inv.items
              .filter((it: any) => it.type === "Ongkir")
              .reduce((sum: number, it: any) => sum + (Number(it.subtotal) || Number(it.quantity) * Number(it.price) || 0), 0);
            const mainItems = inv.items.filter((it: any) => it.type !== "Ongkir");
            setDeliveryFee(ongkirTotal);
            if (mainItems.length > 0) {
              setItems(mainItems.map((it: any) => ({
                ...it,
                subtotal: it.quantity * it.price
              })));
            }
          }
          setDiscount(inv.discount);
          setTax(inv.tax);
          setCurrency((inv as any).currency || "IDR");
          setPendingLateFee(Number((inv as any).pendingLateFee || 0));
          setLateNote((inv as any).lateNote || "");
          setContractId((inv as any).contractId || null);
        }
      };
      loadInvoice();
    } else if (duplicateId) {
      const loadDuplicate = async () => {
        const inv = await getInvoiceById(duplicateId);
        if (inv) {
          setInvoiceId("new");
          setInvoiceNumber(generateInvoiceNumber());
          setCustomerName(inv.customerName);
          setCustomerPhone(inv.customerPhone || "");
          setCustomerEmail(inv.customerEmail || "");
          setInvoiceDate(today);
          setDueDate(inv.dueDate ? new Date(inv.dueDate).toISOString().split("T")[0] : "");
          const defaultStatus = (inv.paymentType === "DP" ? "DP" : (inv.status === "Paid" ? "Pending" : inv.status)) as any;
          setStatus(defaultStatus);
          setPaymentMethod(inv.paymentMethod as any);
          setPaymentType(inv.paymentType as any);
          setDpAmount(inv.dpAmount || 0);
          setDpDate(today);
          setNotes(inv.notes || "");
          setDeliveryLocation((inv as any).deliveryLocation || "");
          setMapsUrl((inv as any).mapsUrl || "");
          setRentalStartDate((inv as any).rentalStartDate || (inv.invoiceDate ? new Date(inv.invoiceDate).toISOString().split("T")[0] : today));
          setRentalEndDate((inv as any).rentalEndDate || (inv.dueDate ? new Date(inv.dueDate).toISOString().split("T")[0] : tomorrow));
          setPickupTime((inv as any).pickupTime || "09:00");
          setReturnTime((inv as any).returnTime || "09:00");
          if (inv.items && inv.items.length > 0) {
            const ongkirTotal = inv.items
              .filter((it: any) => it.type === "Ongkir")
              .reduce((sum: number, it: any) => sum + (Number(it.subtotal) || Number(it.quantity) * Number(it.price) || 0), 0);
            const mainItems = inv.items.filter((it: any) => it.type !== "Ongkir");
            setDeliveryFee(ongkirTotal);
            if (mainItems.length > 0) {
              setItems(mainItems.map((it: any) => ({
                id: generateId(),
                type: it.type || "Paket Tour",
                name: it.name || "",
                description: it.description || "",
                quantity: it.quantity || 1,
                price: it.price || 0,
                subtotal: (it.quantity || 1) * (it.price || 0)
              })));
            }
          }
          setDiscount(inv.discount || 0);
          setTax(inv.tax || 0);
          setCurrency((inv as any).currency || "IDR");
        }
      };
      loadDuplicate();
    }
  }, [editId, duplicateId]);

  const addItem = () => {
    setItems((prev) => [
      ...prev,
      { id: generateId(), type: "Paket Tour", name: "", description: "", quantity: 1, price: 0, subtotal: 0 },
    ]);
  };

  const removeItem = (id: string) => {
    if (items.length === 1) return;
    setItems((prev) => prev.filter((i) => i.id !== id));
  };

  const updateItem = (id: string, field: keyof InvoiceItem, value: string | number) => {
    setItems((prev) =>
      prev.map((item) => {
        if (item.id !== id) return item;
        const updated = { ...item, [field]: value };
        if (field === "quantity" || field === "price") {
          updated.subtotal = updated.quantity * updated.price;
        }
        return updated;
      })
    );
  };

  const applyCatalogSelection = (itemId: string, type: ItemType, selectedId: string) => {
    if (type === "Kendaraan" && selectedId === "__backup__") {
      setItems((prev) =>
        prev.map((item) =>
          item.id === itemId
            ? {
                ...item,
                name: "",
                description: "[Unit Cadangan]",
                price: 0,
                subtotal: 0,
              }
            : item
        )
      );
      return;
    }
    const selected = (catalogByType[type] || []).find((opt) => opt.id === selectedId);
    if (!selected) return;
    setItems((prev) =>
      prev.map((item) => {
        if (item.id !== itemId) return item;
        return {
          ...item,
          name: selected.name,
          description: selected.description,
          price: selected.price,
          subtotal: item.quantity * selected.price,
        };
      })
    );
  };

  const syncVehicleDaysFromDates = (
    startStr: string,
    endStr: string,
    modeOverride?: VehicleServiceMode,
    pickupOverride?: string,
    returnOverride?: string
  ) => {
    if (!startStr || !endStr || endStr < startStr) return;
    const pTime = pickupOverride ?? pickupTime ?? "09:00";
    const rTime = returnOverride ?? returnTime ?? "09:00";
    setItems((prev) =>
      prev.map((it) => {
        if (it.type !== "Kendaraan") return it;
        const itemMode = modeOverride ?? extractDriverModeFromDescription(it.description);
        const days = computeServiceDays(startStr, endStr, itemMode, pTime, rTime);
        return { ...it, quantity: days, subtotal: days * (it.price || 0) };
      })
    );
  };

  const hasVehicleItem = items.some((i) => i.type === "Kendaraan");
  const firstVehicleItem = items.find((i) => i.type === "Kendaraan");
  const matchedVehicleOpt = firstVehicleItem
    ? (catalogByType["Kendaraan"] || []).find((opt) => opt.name === firstVehicleItem.name)
    : undefined;
  const activeBookedRanges = matchedVehicleOpt?.bookedRanges || [];
  const activeTotalUnits = Math.max(1, matchedVehicleOpt?.totalUnits || 1);
  const remainingUnitsForSchedule =
    hasVehicleItem && rentalStartDate
      ? getMinRemainingWithTime(
          activeBookedRanges,
          activeTotalUnits,
          rentalStartDate,
          pickupTime || "09:00",
          rentalEndDate || rentalStartDate,
          returnTime || "09:00"
        )
      : activeTotalUnits;
  const effectiveDeliveryFee = hasVehicleItem || deliveryFee > 0 ? deliveryFee : 0;
  const itemsSubtotal = items.reduce((sum, i) => sum + i.subtotal, 0);
  const subtotal = itemsSubtotal + effectiveDeliveryFee;
  const grandTotal = subtotal - discount + tax;
  const remainingAmount = paymentType === "DP" ? Math.max(0, grandTotal - dpAmount) : 0;

  // Auto-set status when payment type changes
  const handlePaymentTypeChange = (type: PaymentType) => {
    setPaymentType(type);
    if (type === "DP") {
      setStatus("DP");
    } else {
      setStatus("Pending");
    }
  };

  const buildInvoice = (): Invoice => {
    const finalItems: InvoiceItem[] =
      effectiveDeliveryFee > 0
        ? [
            ...items,
            {
              id: generateId(),
              type: "Ongkir" as any,
              name: "Ongkir / Biaya Pengantaran",
              description: "Biaya antar jemput kendaraan",
              quantity: 1,
              price: effectiveDeliveryFee,
              subtotal: effectiveDeliveryFee,
            },
          ]
        : items;

    return {
      id: invoiceId,
      invoiceNumber,
      customerName,
      customerPhone,
      customerEmail,
      invoiceDate,
      dueDate,
      status: paymentType === "Full" && status === "DP" ? "Pending" : status,
      paymentMethod,
      paymentType,
      dpAmount: paymentType === "DP" || dpAmount > 0 ? dpAmount : 0,
      dpDate: paymentType === "DP" || dpAmount > 0 ? dpDate : "",
      remainingAmount,
      paidFull: paymentType === "Full" ? status === "Paid" : false,
      notes,
      items: finalItems,
      subtotal,
      discount,
      tax,
      grandTotal,
      expenses: [],
      totalExpense: 0,
      netProfit: 0,
      currency,
    };
  };

  const handleSave = async () => {
    setLoading(true);
    try {
      const inv: any = buildInvoice();
      if (hasVehicleItem) {
        inv.deliveryLocation = deliveryLocation.trim();
        inv.mapsUrl = mapsUrl.trim();
        inv.rentalStartDate = rentalStartDate || invoiceDate;
        inv.rentalEndDate = rentalEndDate || dueDate || rentalStartDate || invoiceDate;
        inv.pickupTime = pickupTime || "09:00";
        inv.returnTime = returnTime || "09:00";
      }
      const saved: any = await saveInvoice(inv);
      const needsAgreement = inv.items.some(
        (it: any) =>
          it.type === "Kendaraan" &&
          extractDriverModeFromDescription(it.description) !== "with_driver"
      );

      if (needsAgreement && saved?.id) {
        setVehiclePromptId(saved.id);
      } else {
        setStatusModal({
          isOpen: true,
          type: "success",
          title: "Invoice Saved",
          message: `Invoice ${invoiceNumber} has been successfully saved to the database.`
        });
        setTimeout(() => {
          router.push("/admin/invoice/list");
        }, 2000);
      }
    } catch (error: any) {
      setStatusModal({
        isOpen: true,
        type: "error",
        title: "Save Failed",
        message: error.message || "An error occurred while saving the invoice. Please double check your data."
      });
    } finally {
      setLoading(false);
    }
  };

  const previewInvoice = buildInvoice();

  const handleDownloadPDF = async () => {
    try {
      setLoadingPDF(true);
      const { pdf } = await import("@react-pdf/renderer");
      const InvoicePDF = (await import("@/components/admin/InvoicePDF")).default;

      const blob = await pdf(
        <InvoicePDF invoice={previewInvoice} />
      ).toBlob();
      
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `invoice-${previewInvoice.invoiceNumber}.pdf`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    } catch (error) {
      console.error("Failed to generate PDF:", error);
      setStatusModal({
        isOpen: true,
        type: "error",
        title: "Download Failed",
        message: "Failed to generate PDF. Please try again.",
      });
    } finally {
      setLoadingPDF(false);
    }
  };

  return (
    <div className="space-y-6 print:space-y-0">
      <div className="print:hidden space-y-6">
        <div>
          <h1 className="text-[20px] font-bold text-slate-800">
            {editId ? "Edit Invoice" : duplicateId ? "Duplicate Invoice" : "Create Invoice"}
          </h1>
          <p className="text-[13px] text-slate-500 mt-0.5">
            {editId
              ? "Update customer invoice details"
              : duplicateId
              ? "Create a duplicate invoice based on an existing one"
              : "Create a new invoice for customer"}
          </p>
        </div>

        {duplicateId && (
          <div className="bg-amber-50 border border-amber-200 text-amber-800 px-4 py-3 rounded-xl flex items-center gap-2.5 text-[13px]">
            <Copy size={16} className="text-amber-600 shrink-0" />
            <div>
              <strong>Mode Duplikat:</strong> Formulir ini diisi berdasarkan invoice sebelumnya dengan nomor invoice baru. Data baru hanya akan tersimpan ke database jika Anda menekan tombol <strong>Save Invoice</strong>.
            </div>
          </div>
        )}

        {(() => {
          const savedLateItems = items.filter((it) => it.type === "Denda");
          const savedLateTotal = savedLateItems.reduce(
            (sum, it) => sum + (Number(it.subtotal) || Number(it.quantity) * Number(it.price) || 0),
            0
          );
          const totalLate = savedLateTotal + pendingLateFee;
          if (!editId || totalLate <= 0) return null;
          return (
            <div className="bg-rose-50 border border-rose-200 text-rose-900 px-4 py-3.5 rounded-xl flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <AlertTriangle size={18} className="text-rose-600 shrink-0 mt-0.5" />
                <div>
                  <p className="text-[13px] font-bold text-rose-800">
                    Info Denda Keterlambatan: {formatCurrency(totalLate, currency)}
                  </p>
                  <p className="text-[12px] text-rose-600 mt-0.5">
                    {lateNote || savedLateItems[0]?.description || "Denda keterlambatan pengembalian unit dari Agreement."}
                  </p>
                  {pendingLateFee > 0 && savedLateTotal === 0 && (
                    <p className="text-[11.5px] text-rose-700 font-medium mt-1">
                      Denda ini belum masuk ke daftar item invoice di bawah. Klik tombol di samping jika ingin memasukkannya permanen ke invoice.
                    </p>
                  )}
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {pendingLateFee > 0 && savedLateTotal === 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      const alreadyPaidBeforeLate =
                        status === "Paid"
                          ? grandTotal
                          : paymentType === "DP"
                          ? dpAmount
                          : 0;
                      setItems((prev) => [
                        ...prev,
                        {
                          id: generateId(),
                          type: "Denda",
                          name: "Biaya Keterlambatan (Overtime)",
                          description: lateNote || "Denda keterlambatan pengembalian unit",
                          quantity: 1,
                          price: pendingLateFee,
                          subtotal: pendingLateFee,
                        },
                      ]);
                      if (alreadyPaidBeforeLate > 0) {
                        setPaymentType("DP");
                        setDpAmount(alreadyPaidBeforeLate);
                        if (!dpDate) {
                          setDpDate(invoiceDate || new Date().toISOString().split("T")[0]);
                        }
                        setStatus("DP");
                      }
                      setPendingLateFee(0);
                    }}
                    className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[12px] font-semibold transition-colors"
                  >
                    + Masukkan ke Item Invoice
                  </button>
                )}
                {contractId && (
                  <Link
                    href={`/admin/agreement?edit=${encodeURIComponent(contractId)}`}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-rose-200 text-[12px] font-semibold text-rose-700 hover:bg-rose-100 transition-colors"
                  >
                    <FileSignature size={13} />
                    Lihat Agreement
                  </Link>
                )}
              </div>
            </div>
          );
        })()}
 
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
          <div className="xl:col-span-2 space-y-5">
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5">
              <h2 className="text-[14px] font-semibold text-slate-800 mb-4">Invoice & Customer Information</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[13px] font-medium text-slate-700 mb-1.5">Invoice Number</label>
                  <input type="text" value={invoiceNumber} readOnly
                    className="w-full px-3 py-2.5 text-[13.5px] border border-slate-300 rounded-lg bg-slate-50 text-slate-500 cursor-not-allowed" />
                </div>
                <Input label="Customer Name" placeholder="Full customer name" value={customerName} onChange={(e) => setCustomerName(e.target.value)} id="customer-name" />
                <Input label="Phone / WhatsApp Number" placeholder="+62812345678" type="tel" value={customerPhone} onChange={(e) => setCustomerPhone(e.target.value)} id="customer-phone" />
                <Input label="Customer Email" placeholder="customer@email.com" type="email" value={customerEmail} onChange={(e) => setCustomerEmail(e.target.value)} id="customer-email" />
                <Input label="Invoice Date" type="date" value={invoiceDate} onChange={(e) => setInvoiceDate(e.target.value)} id="invoice-date" />
                <Input label="Due Date" type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} id="due-date" />
                <Select label="Payment Method" id="payment-method" options={paymentOptions} value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)} />
                <Select label="Status" id="invoice-status" options={statusOptions} value={status} onChange={(e) => setStatus(e.target.value as Invoice["status"])} />
                <Select label="Currency" id="invoice-currency" options={currencyOptions} value={currency} onChange={(e) => setCurrency(e.target.value)} />
                <div className="sm:col-span-2">
                  <Textarea label="Notes" placeholder="Additional notes for customer..." rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} id="invoice-notes" />
                </div>
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-[14px] font-semibold text-slate-800">Invoice Items</h2>
                <Button variant="outline" size="sm" icon={<Plus size={14} />} onClick={addItem}>
                  Add Item
                </Button>
              </div>
 
              <div className="space-y-4">
                {items.map((item, index) => (
                  <div key={item.id || `${item.name}-${index}`} className="border border-slate-200 rounded-xl p-4 space-y-3 bg-slate-50/50">
                    <div className="flex items-center justify-between">
                      <span className="text-[12px] font-semibold text-slate-500 uppercase tracking-wide">Item {index + 1}</span>
                      {items.length > 1 && (
                        <button onClick={() => removeItem(item.id)} className="p-1.5 rounded-lg text-red-400 hover:bg-red-50 hover:text-red-500 transition-colors">
                          <Trash size={14} />
                        </button>
                      )}
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      <div className="col-span-2 sm:col-span-1">
                        <label className="block text-[12.5px] font-medium text-slate-700 mb-1">Type</label>
                        <select value={item.type} onChange={(e) => updateItem(item.id, "type", e.target.value as ItemType)}
                          className="w-full px-3 py-2.5 text-[13px] border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-400">
                          {itemTypeOptions.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                        </select>
                      </div>
                      {item.type !== "Custom" && (catalogByType[item.type]?.length ?? 0) > 0 && (
                        <div className="col-span-2 sm:col-span-3">
                          <label className="block text-[12.5px] font-medium text-slate-700 mb-1">
                            {catalogLabelByType[item.type] || "Choose Item"}
                          </label>
                          <select
                            value={
                              item.type === "Kendaraan" &&
                              (item.description || "").toLowerCase().includes("unit cadangan")
                                ? "__backup__"
                                : (catalogByType[item.type] || []).find((opt) => opt.name === item.name)?.id || ""
                            }
                            onChange={(e) => applyCatalogSelection(item.id, item.type, e.target.value)}
                            className="w-full px-3 py-2.5 text-[13px] border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-400"
                          >
                            <option value="">-- Select from catalog (or type manually below) --</option>
                            {(catalogByType[item.type] || []).map((opt) => (
                              <option key={opt.id} value={opt.id}>
                                {opt.name} — {formatRupiah(opt.price)}
                              </option>
                            ))}
                            {item.type === "Kendaraan" && (
                              <option value="__backup__">Kendaraan Lain / Cadangan (Input Manual)</option>
                            )}
                          </select>
                        </div>
                      )}
                      <div className={item.type !== "Custom" && (catalogByType[item.type]?.length ?? 0) > 0 ? "col-span-2 sm:col-span-4" : "col-span-2 sm:col-span-3"}>
                        <label className="block text-[12.5px] font-medium text-slate-700 mb-1">Item Name</label>
                        <input type="text" value={item.name} onChange={(e) => updateItem(item.id, "name", e.target.value)} placeholder="Service or product name"
                          className="w-full px-3 py-2.5 text-[13px] border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-400" />
                      </div>
                      <div className="col-span-2">
                        <label className="block text-[12.5px] font-medium text-slate-700 mb-1">Description</label>
                        <input type="text" value={item.description} onChange={(e) => updateItem(item.id, "description", e.target.value)} placeholder="Short description"
                          className="w-full px-3 py-2.5 text-[13px] border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-400" />
                      </div>
                      {item.type === "Kendaraan" && (() => {
                        const isBackupItem = (item.description || "").toLowerCase().includes("unit cadangan");
                        const matchedVeh = isBackupItem
                          ? undefined
                          : (catalogByType["Kendaraan"] || []).find(
                              (opt) => opt.name === item.name
                            );
                        const plates = matchedVeh?.plateNumbers || [];
                        const monthly = matchedVeh?.monthlyPrice || 0;
                        const currentPlate = extractPlateFromDescription(item.description);
                        const currentMode = extractDriverModeFromDescription(item.description);
                        const handleModeSelect = (mode: VehicleServiceMode) => {
                          const nextDesc = upsertDriverModeInDescription(item.description, mode);
                          const nextPrice =
                            mode === "with_driver" && (matchedVeh?.withDriverPrice || 0) > 0
                              ? matchedVeh!.withDriverPrice!
                              : mode === "self_drive" && (matchedVeh?.selfDrivePrice || 0) > 0
                                ? matchedVeh!.selfDrivePrice!
                                : item.price;
                          let targetEnd = rentalEndDate || rentalStartDate;
                          let targetRet = returnTime || pickupTime || "09:00";
                          if (mode === "with_driver") {
                            const { time: plus12, crossesMidnight } = add12HoursToTime(pickupTime || "09:00");
                            targetRet = plus12;
                            setReturnTime(plus12);
                            if (rentalStartDate) {
                              if (crossesMidnight) {
                                const d = new Date(`${rentalStartDate}T00:00:00`);
                                d.setDate(d.getDate() + 1);
                                targetEnd = d.toISOString().split("T")[0];
                              } else {
                                targetEnd = rentalStartDate;
                              }
                              setRentalEndDate(targetEnd);
                            }
                          } else {
                            targetRet = pickupTime || "09:00";
                            setReturnTime(targetRet);
                          }
                          const nextQty = rentalStartDate
                            ? computeServiceDays(
                                rentalStartDate,
                                targetEnd,
                                mode,
                                pickupTime || "09:00",
                                targetRet
                              )
                            : item.quantity;
                          setItems((prev) =>
                            prev.map((it) =>
                              it.id === item.id
                                ? {
                                    ...it,
                                    description: nextDesc,
                                    price: nextPrice,
                                    quantity: nextQty,
                                    subtotal: nextQty * nextPrice,
                                  }
                                : it
                            )
                          );
                        };
                        return (
                          <div className="col-span-2 sm:col-span-4 grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                            <div>
                              <label className="block text-[12px] font-medium text-slate-600 mb-1">
                                Layanan Sewa
                              </label>
                              <select
                                value={currentMode}
                                onChange={(e) => handleModeSelect(e.target.value as VehicleServiceMode)}
                                className="w-full px-3 py-2 text-[13px] border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-400"
                              >
                                <option value="self_drive">
                                  Lepas Kunci
                                  {matchedVeh?.selfDrivePrice ? ` (${formatRupiah(matchedVeh.selfDrivePrice)})` : ""}
                                </option>
                                <option value="with_driver">
                                  Dengan Driver (12 jam/hari) — Tanpa Agreement
                                  {matchedVeh?.withDriverPrice ? ` (${formatRupiah(matchedVeh.withDriverPrice)}/12 jam)` : ""}
                                </option>
                              </select>
                            </div>
                            {plates.length > 0 ? (
                              <div>
                                <label className="block text-[12px] font-medium text-slate-600 mb-1">
                                  Pilih Plat Nomor
                                </label>
                                <select
                                  value={currentPlate}
                                  onChange={(e) =>
                                    updateItem(
                                      item.id,
                                      "description",
                                      upsertPlateInDescription(item.description, e.target.value)
                                    )
                                  }
                                  className="w-full px-3 py-2 text-[13px] font-mono border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-400"
                                >
                                  <option value="">-- Pilih Plat (Opsional) --</option>
                                  {plates.map((p) => (
                                    <option key={p} value={p}>
                                      {p}
                                    </option>
                                  ))}
                                </select>
                              </div>
                            ) : isBackupItem ? (
                              <div>
                                <label className="block text-[12px] font-medium text-slate-600 mb-1">
                                  Plat Nomor / DK (Unit Cadangan)
                                </label>
                                <input
                                  type="text"
                                  value={currentPlate}
                                  onChange={(e) => {
                                    const nextDesc = upsertPlateInDescription(
                                      item.description,
                                      e.target.value.toUpperCase()
                                    );
                                    updateItem(
                                      item.id,
                                      "description",
                                      nextDesc.toLowerCase().includes("unit cadangan")
                                        ? nextDesc
                                        : `${nextDesc} [Unit Cadangan]`.trim()
                                    );
                                  }}
                                  placeholder="Contoh: DK 1234 XX"
                                  className="w-full px-3 py-2 text-[13px] font-mono border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-400"
                                />
                              </div>
                            ) : null}
                            {monthly > 0 && (
                              <div className="flex items-end">
                                <button
                                  type="button"
                                  onClick={() => updateItem(item.id, "price", monthly)}
                                  className="px-3 py-2 rounded-lg border border-orange-200 bg-orange-50 text-orange-700 text-[12px] font-semibold hover:bg-orange-100 transition-colors"
                                >
                                  Pakai Tarif Bulanan ({formatRupiah(monthly)})
                                </button>
                              </div>
                            )}
                          </div>
                        );
                      })()}
                      <div>
                        <label className="block text-[12.5px] font-medium text-slate-700 mb-1">Qty</label>
                        <input type="number" min={1} value={item.quantity} onChange={(e) => updateItem(item.id, "quantity", Number(e.target.value))}
                          className="w-full px-3 py-2.5 text-[13px] border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-400" />
                      </div>
                      <div>
                        <label className="block text-[12.5px] font-medium text-slate-700 mb-1">Price ({currency})</label>
                        <CurrencyInput value={item.price || 0} onChange={(val) => updateItem(item.id, "price", val)} currency={currency} />
                      </div>
                    </div>
                    <div className="flex justify-end">
                      <p className="text-[13px] font-semibold text-slate-700">
                        Subtotal: <span className="text-orange-600">{formatCurrency(item.subtotal, currency)}</span>
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {hasVehicleItem && (
              <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-[14px] font-semibold text-slate-800">
                      Detail Pengantaran &amp; Jadwal Sewa Kendaraan
                    </h2>
                    <p className="text-[12px] text-slate-500 mt-0.5">
                      Terintegrasi dengan ketersediaan armada, Booking, Jadwal, dan Agreement.
                    </p>
                  </div>
                  {matchedVehicleOpt && (
                    <span
                      className={`inline-flex items-center px-2.5 py-1 rounded-full text-[11.5px] font-semibold border ${
                        remainingUnitsForSchedule > 0
                          ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                          : "bg-rose-50 text-rose-700 border-rose-200"
                      }`}
                    >
                      {remainingUnitsForSchedule > 0
                        ? `Tersedia (${remainingUnitsForSchedule}/${activeTotalUnits} unit ready)`
                        : `Unit penuh pada jadwal ini (0/${activeTotalUnits})`}
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="block text-[12.5px] font-medium text-slate-700 mb-1">
                      Tanggal Pengambilan
                    </label>
                    <DatePickerField
                      value={rentalStartDate}
                      onChange={(val) => {
                        setRentalStartDate(val);
                        const activeMode = firstVehicleItem
                          ? extractDriverModeFromDescription(firstVehicleItem.description)
                          : "self_drive";
                        let nextEnd = rentalEndDate && rentalEndDate >= val ? rentalEndDate : val;
                        if (activeMode === "with_driver" && val) {
                          const { time: plus12, crossesMidnight } = add12HoursToTime(pickupTime || "09:00");
                          setReturnTime(plus12);
                          if (crossesMidnight) {
                            const d = new Date(`${val}T00:00:00`);
                            d.setDate(d.getDate() + 1);
                            nextEnd = d.toISOString().split("T")[0];
                          } else {
                            nextEnd = val;
                          }
                          setRentalEndDate(nextEnd);
                        } else if (rentalEndDate && rentalEndDate < val) {
                          setRentalEndDate(val);
                        }
                        syncVehicleDaysFromDates(val, nextEnd, activeMode);
                      }}
                      bookedRanges={activeBookedRanges}
                      totalUnits={activeTotalUnits}
                      allowPast
                      placeholder="Pilih tanggal ambil"
                    />
                  </div>
                  <Input
                    label="Jam Pengambilan"
                    type="time"
                    value={pickupTime}
                    onChange={(e) => {
                      const nextVal = e.target.value || "09:00";
                      setPickupTime(nextVal);
                      const activeMode = firstVehicleItem
                        ? extractDriverModeFromDescription(firstVehicleItem.description)
                        : "self_drive";
                      let nextRet = returnTime;
                      if (activeMode === "with_driver") {
                        nextRet = add12HoursToTime(nextVal).time;
                        setReturnTime(nextRet);
                      }
                      if (rentalStartDate && rentalEndDate) {
                        syncVehicleDaysFromDates(rentalStartDate, rentalEndDate, activeMode, nextVal, nextRet);
                      }
                    }}
                    id="invoice-pickup-time"
                  />

                  <div>
                    <label className="block text-[12.5px] font-medium text-slate-700 mb-1">
                      Tanggal Pengembalian
                    </label>
                    <DatePickerField
                      value={rentalEndDate}
                      min={rentalStartDate || undefined}
                      onChange={(val) => {
                        setRentalEndDate(val);
                        if (rentalStartDate) {
                          syncVehicleDaysFromDates(rentalStartDate, val);
                        }
                      }}
                      bookedRanges={activeBookedRanges}
                      totalUnits={activeTotalUnits}
                      allowPast
                      placeholder="Pilih tanggal kembali"
                    />
                  </div>
                  <Input
                    label="Jam Pengembalian"
                    type="time"
                    value={returnTime}
                    onChange={(e) => {
                      const nextRet = e.target.value || "09:00";
                      setReturnTime(nextRet);
                      if (rentalStartDate && rentalEndDate) {
                        syncVehicleDaysFromDates(rentalStartDate, rentalEndDate, undefined, undefined, nextRet);
                      }
                    }}
                    id="invoice-return-time"
                  />

                  {(() => {
                    const activeMode = firstVehicleItem
                      ? extractDriverModeFromDescription(firstVehicleItem.description)
                      : "self_drive";
                    const ot = computeBookingOvertimeFee({
                      startDate: rentalStartDate,
                      endDate: rentalEndDate || rentalStartDate,
                      pickupTime: pickupTime || "09:00",
                      returnTime: returnTime || "09:00",
                      dailyRate: firstVehicleItem?.price || 0,
                      serviceMode: activeMode,
                    });
                    if (ot.overtimeFee <= 0) return null;
                    return (
                      <div className="sm:col-span-2 rounded-xl bg-rose-50 border border-rose-200 p-3 flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <p className="text-[12.5px] font-semibold text-rose-700">
                            Tambahan Waktu ({ot.extraHours} jam): +{formatRupiah(ot.overtimeFee)}
                          </p>
                          <p className="text-[11px] text-rose-600">
                            Jam kembali ({returnTime}) melebihi jam {ot.expectedReturnTime} ({ot.breakdownText}).
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setItems((prev) => {
                              const exists = prev.some((i) => i.type === "Denda");
                              if (exists) {
                                return prev.map((i) =>
                                  i.type === "Denda"
                                    ? {
                                        ...i,
                                        name: `Tambahan Waktu (${ot.extraHours} jam)`,
                                        description: ot.breakdownText,
                                        quantity: 1,
                                        price: ot.overtimeFee,
                                        subtotal: ot.overtimeFee,
                                      }
                                    : i
                                );
                              }
                              return [
                                ...prev,
                                {
                                  id: `ot-${Date.now()}`,
                                  type: "Denda",
                                  name: `Tambahan Waktu (${ot.extraHours} jam)`,
                                  description: ot.breakdownText,
                                  quantity: 1,
                                  price: ot.overtimeFee,
                                  subtotal: ot.overtimeFee,
                                },
                              ];
                            });
                          }}
                          className="px-3 py-1.5 rounded-lg bg-rose-600 text-white text-[11.5px] font-semibold hover:bg-rose-700 cursor-pointer"
                        >
                          Tambahkan ke Item Denda
                        </button>
                      </div>
                    );
                  })()}

                  <div className="sm:col-span-2">
                    <Input
                      label="Alamat Pengantaran"
                      placeholder="Contoh: Hotel Mulia Nusa Dua / Bandara Ngurah Rai"
                      value={deliveryLocation}
                      onChange={(e) => setDeliveryLocation(e.target.value)}
                      id="invoice-delivery-location"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <Input
                      label="Link Google Maps (Opsional)"
                      placeholder="https://maps.app.goo.gl/..."
                      value={mapsUrl}
                      onChange={(e) => setMapsUrl(e.target.value)}
                      id="invoice-maps-url"
                    />
                  </div>
                </div>
              </div>
            )}

            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5">
              <h2 className="text-[14px] font-semibold text-slate-800 mb-4">Payment Type</h2>
              <div className="grid grid-cols-2 gap-3 mb-4">
                <button
                  onClick={() => handlePaymentTypeChange("Full")}
                  className={`flex items-center gap-3 p-4 rounded-xl border-2 transition-all ${
                    paymentType === "Full"
                      ? "border-orange-500 bg-orange-50"
                      : "border-slate-200 hover:border-slate-300"
                  }`}
                >
                  <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${paymentType === "Full" ? "bg-orange-600" : "bg-slate-100"}`}>
                    <Ds size={18} className={paymentType === "Full" ? "text-white" : "text-slate-400"} />
                  </div>
                  <div className="text-left">
                    <p className={`text-[13.5px] font-semibold ${paymentType === "Full" ? "text-orange-700" : "text-slate-700"}`}>
                      Full Payment
                    </p>
                    <p className="text-[12px] text-slate-400">Fully paid upfront</p>
                  </div>
                </button>
                <button
                  onClick={() => handlePaymentTypeChange("DP")}
                  className={`flex items-center gap-3 p-4 rounded-xl border-2 transition-all ${
                    paymentType === "DP"
                      ? "border-amber-500 bg-amber-50"
                      : "border-slate-200 hover:border-slate-300"
                  }`}
                >
                  <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${paymentType === "DP" ? "bg-amber-500" : "bg-slate-100"}`}>
                    <Cc size={18} className={paymentType === "DP" ? "text-white" : "text-slate-400"} />
                  </div>
                  <div className="text-left">
                    <p className={`text-[13.5px] font-semibold ${paymentType === "DP" ? "text-amber-700" : "text-slate-700"}`}>
                      Down Payment (DP)
                    </p>
                    <p className="text-[12px] text-slate-400">Pay partial deposit first</p>
                  </div>
                </button>
              </div>

              {paymentType === "DP" && (
                <div className="grid grid-cols-2 gap-4 pt-4 border-t border-slate-100">
                  <div>
                    <CurrencyInput
                      label={`Deposit Amount (${currency})`}
                      value={dpAmount || 0}
                      onChange={(val) => setDpAmount(val)}
                      currency={currency}
                      placeholder="Enter deposit amount"
                      className="border-amber-300 bg-amber-50 focus:border-amber-400"
                    />
                  </div>
                  <Input label="Deposit Payment Date" type="date" value={dpDate} onChange={(e) => setDpDate(e.target.value)} id="dp-date" />
                  {grandTotal > 0 && dpAmount > 0 && (
                    <div className="col-span-2 bg-amber-50 border border-amber-200 rounded-xl p-3 grid grid-cols-3 gap-3">
                      <div className="text-center">
                        <p className="text-[10.5px] text-amber-600 font-medium uppercase tracking-wide mb-0.5">Total Invoice</p>
                        <p className="text-[13px] font-bold text-amber-800">{formatCurrency(grandTotal, currency)}</p>
                      </div>
                      <div className="text-center border-x border-amber-200">
                        <p className="text-[10.5px] text-amber-600 font-medium uppercase tracking-wide mb-0.5">Deposit Paid</p>
                        <p className="text-[13px] font-bold text-orange-700">{formatCurrency(dpAmount, currency)}</p>
                      </div>
                      <div className="text-center">
                        <p className="text-[10.5px] text-amber-600 font-medium uppercase tracking-wide mb-0.5">Balance Due</p>
                        <p className="text-[13px] font-bold text-red-600">{formatCurrency(remainingAmount, currency)}</p>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
 
          <div className="space-y-5">
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5">
              <h2 className="text-[14px] font-semibold text-slate-800 mb-4">Invoice Summary</h2>
              <div className="space-y-2">
                <div className="flex justify-between items-center py-2 border-b border-slate-100">
                  <span className="text-[13px] text-slate-500">Subtotal Item</span>
                  <span className="text-[13px] font-semibold text-slate-800">{formatCurrency(itemsSubtotal, currency)}</span>
                </div>
                {(hasVehicleItem || deliveryFee > 0) && (
                  <div className="flex justify-between items-center py-2 border-b border-slate-100">
                    <span className="text-[13px] text-slate-500">Ongkir (Manual)</span>
                    <div className="flex items-center gap-2">
                      <span className="text-[12px] text-slate-400">{currency}</span>
                      <CurrencyInput
                        value={deliveryFee || 0}
                        onChange={(val) => setDeliveryFee(val)}
                        currency={currency}
                        className="w-28 text-right"
                      />
                    </div>
                  </div>
                )}
                <div className="flex justify-between items-center py-2 border-b border-slate-100">
                  <span className="text-[13px] text-slate-500">Discount</span>
                  <div className="flex items-center gap-2">
                    <span className="text-[12px] text-slate-400">{currency}</span>
                    <CurrencyInput value={discount || 0} onChange={(val) => setDiscount(val)} currency={currency} className="w-28 text-right" />
                  </div>
                </div>
                <div className="flex justify-between items-center py-2 border-b border-slate-100">
                  <span className="text-[13px] text-slate-500">Tax ({currency})</span>
                  <div className="flex items-center gap-2">
                    <span className="text-[12px] text-slate-400">{currency}</span>
                    <CurrencyInput value={tax || 0} onChange={(val) => setTax(val)} currency={currency} className="w-28 text-right" />
                  </div>
                </div>
                <div className="flex justify-between items-center pt-2">
                  <span className="text-[14px] font-bold text-slate-800">Grand Total</span>
                  <span className="text-[16px] font-bold text-orange-600">{formatCurrency(grandTotal, currency)}</span>
                </div>
 
                {paymentType === "DP" && (
                  <div className="border-t border-slate-100 pt-3 mt-1 space-y-2">
                    <div className="flex justify-between items-center py-1.5 bg-orange-50 rounded-lg px-2">
                      <span className="text-[12.5px] text-orange-700 font-medium">Deposit Paid</span>
                      <span className="text-[12.5px] font-bold text-orange-700">- {formatCurrency(dpAmount, currency)}</span>
                    </div>
                    <div className="flex justify-between items-center py-1.5 bg-red-50 rounded-lg px-2">
                      <span className="text-[12.5px] text-red-600 font-medium">Balance Due</span>
                      <span className="text-[13px] font-bold text-red-600">{formatCurrency(remainingAmount, currency)}</span>
                    </div>
                  </div>
                )}
              </div>
            </div>
 
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-2.5">
              <Button className="w-full" onClick={handleSave} icon={<Sv size={15} />} loading={loading}>Save Invoice</Button>
              <Button variant="outline" className="w-full" icon={<View size={15} />} onClick={() => setPreviewOpen(true)}>Preview Invoice</Button>
              <Button variant="secondary" className="w-full" icon={<Dl size={15} />} onClick={handleDownloadPDF} loading={loadingPDF}>
                {loadingPDF ? "Generating PDF..." : "Download PDF"}
              </Button>
            </div>
 
            <div className="bg-orange-50 rounded-2xl border border-orange-100 p-4">
              <p className="text-[12px] text-orange-700 font-medium mb-1">Information</p>
              <p className="text-[12px] text-orange-600">
                After saving, you can add expenses/costs from the Invoice - Expense menu. For down payment (DP) invoices, the remaining balance settlement can be recorded in the Invoice List.
              </p>
            </div>
          </div>
        </div>
      </div>
 
      <Modal isOpen={previewOpen} onClose={() => setPreviewOpen(false)} title="Preview Invoice" size="xl">
        <div className="overflow-auto max-h-[75vh] print:max-h-none print:overflow-visible">
          <InvoicePrint invoice={previewInvoice} />
        </div>
        <div className="flex gap-3 pt-4 border-t border-slate-100 mt-4 print:hidden">
          <Button className="flex-1" icon={<Dl size={15} />} onClick={handleDownloadPDF} loading={loadingPDF}>
            {loadingPDF ? "Generating PDF..." : "Download PDF"}
          </Button>
          <Button variant="outline" className="flex-1" onClick={() => setPreviewOpen(false)}>Close</Button>
        </div>
      </Modal>

      <Modal
        isOpen={Boolean(vehiclePromptId)}
        onClose={() => {
          setVehiclePromptId(null);
          router.push("/admin/invoice/list");
        }}
        title="Invoice Kendaraan Tersimpan"
        size="md"
      >
        <div className="space-y-4">
          <p className="text-[13.5px] text-slate-600 leading-relaxed">
            Invoice <strong>{invoiceNumber}</strong> berisi item <strong>Kendaraan</strong> dan sudah masuk ke antrean{" "}
            <strong className="text-orange-700">Agreement &rarr; Belum Diproses</strong>. Apakah Anda ingin langsung memproses perjanjian sewanya sekarang?
          </p>
          <div className="flex flex-col sm:flex-row gap-2.5 pt-2">
            <Button
              className="flex-1"
              onClick={() => {
                const targetId = vehiclePromptId;
                setVehiclePromptId(null);
                router.push(`/admin/agreement?fromInvoice=${encodeURIComponent(targetId || "")}`);
              }}
            >
              Proses Agreement Sekarang
            </Button>
            <Button
              variant="outline"
              className="flex-1"
              onClick={() => {
                setVehiclePromptId(null);
                router.push("/admin/invoice/list");
              }}
            >
              Nanti (Ke Invoice List)
            </Button>
          </div>
        </div>
      </Modal>

      <StatusModal
        isOpen={statusModal.isOpen}
        onClose={() => setStatusModal({ ...statusModal, isOpen: false })}
        type={statusModal.type}
        title={statusModal.title}
        message={statusModal.message}
      />
    </div>
  );
}
