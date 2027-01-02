"use server";

import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import { requireAdmin, requireStaffAdmin, requireSuperAdmin } from "@/lib/auth-helper";
import { logActivity } from "@/lib/activity-log";
import { createContract, deleteContract, listContracts, updateContract } from "@/lib/rental-storage";
import { createBooking, deleteBooking, listBookings, updateBooking } from "@/lib/booking-storage";
import { deriveInvoicePaymentSummary } from "@/lib/booking-sync";
import {
  buildContractDataFromInvoiceOrBooking,
  calculateLateFee,
  calculateRentalFinancials,
} from "@/lib/rental-agreement";
import { extractDriverModeFromDescription, extractPlateFromDescription } from "@/lib/vehicle-meta";
import { z } from "zod";
import { TourPackageSchema } from "@/lib/validations/package";
import { InvoiceSchema } from "@/lib/validations/invoice";
import { ExpenseSchema } from "@/lib/validations/expense";
import { AccommodationSchema } from "@/lib/validations/accommodation";
import { VehicleSchema } from "@/lib/validations/vehicle";

// --- Helpers ---
async function handleError(error: any, defaultMessage: string) {
  console.error(`Action Error [${defaultMessage}]:`, error);
  if (error instanceof z.ZodError) {
    throw new Error(error.issues[0].message);
  }
  if (error.message === "Unauthorized") {
    throw new Error("Unauthorized");
  }
  if (error.code === "P2002") {
    throw new Error("Data sudah ada di database (Nomor Invoice duplikat).");
  }
  throw new Error(defaultMessage);
}

// --- Tour Packages ---
export async function saveTourPackage(rawData: any) {
  const actor = await requireSuperAdmin();
  try {
    const data = TourPackageSchema.parse(rawData);
    const isNew = !data.id || data.id === "new";
    
    const dbData = {
      name: data.name,
      location: data.location || "",
      duration: data.duration || "",
      price: data.price,
      priceSharing: data.priceSharing || 0,
      priceRules: data.priceRules || null,
      discount: data.discount || 0,
      description: data.description || "",
      facilities: data.facilities || [],
      imageUrl: data.imageUrl || null,
      status: data.status,
    };

    const result = await prisma.tourPackage.upsert({
      where: { id: (data.id && data.id !== "new") ? data.id : "new" },
      update: dbData,
      create: dbData,
    });
    await logActivity({
      actor: actor as any,
      action: isNew ? "Buat Paket Tour" : "Edit Paket Tour",
      module: "Katalog",
      detail: data.name,
      targetId: (result as any)?.id || null,
    });
    revalidatePath("/admin/packages");
    revalidatePath("/destinasi");
    revalidatePath("/");
    return result;
  } catch (error) {
    return handleError(error, "Gagal menyimpan paket tour");
  }
}

export async function deleteTourPackage(id: string) {
  const actor = await requireSuperAdmin();
  try {
    await prisma.tourPackage.delete({ where: { id } });
    await logActivity({
      actor: actor as any,
      action: "Hapus Paket Tour",
      module: "Katalog",
      detail: `Paket Tour ID: ${id}`,
      targetId: id,
    });
    revalidatePath("/admin/packages");
    revalidatePath("/destinasi");
    revalidatePath("/");
  } catch (error) {
    return handleError(error, "Gagal menghapus paket tour");
  }
}

// --- Accommodations ---
export async function saveAccommodation(rawData: any) {
  await requireSuperAdmin();
  try {
    const data = AccommodationSchema.parse(rawData);
    const isNew = !data.id || data.id === "new";

    const dbData = {
      name: data.name,
      type: data.type,
      location: data.location || "",
      pricePerNight: data.pricePerNight,
      discount: data.discount || 0,
      facilities: data.facilities || [],
      description: data.description || "",
      imageUrl: data.imageUrl || null,
      status: data.status,
    };

    const result = await prisma.accommodation.upsert({
      where: { id: (data.id && data.id !== "new") ? data.id : "new" },
      update: dbData,
      create: dbData,
    });
    revalidatePath("/admin/accommodations");
    revalidatePath("/destinasi");
    revalidatePath("/");
    return result;
  } catch (error) {
    return handleError(error, "Gagal menyimpan akomodasi");
  }
}

export async function deleteAccommodation(id: string) {
  await requireSuperAdmin();
  try {
    await prisma.accommodation.delete({ where: { id } });
    revalidatePath("/admin/accommodations");
    revalidatePath("/destinasi");
    revalidatePath("/");
  } catch (error) {
    return handleError(error, "Gagal menghapus akomodasi");
  }
}

// --- Vehicles ---
export async function saveVehicle(rawData: any) {
  await requireSuperAdmin();
  try {
    const data = VehicleSchema.parse(rawData);
    const isNew = !data.id || data.id === "new";
    
    const dbData = {
      name: data.name,
      type: data.vehicleType,
      brand: data.brand || "",
      locations: data.locations || [],
      capacity: data.capacity || 4,
      totalUnits: data.totalUnits ?? 1,
      pricePerDay: data.pricePerDay,
      discount: data.discount || 0,
      driverIncluded: data.driverIncluded,
      description: data.description || "",
      imageUrl: data.imageUrl || null,
      status: data.status,
      priceSettings: data.priceSettings || null,
      facilities: data.facilities || [],
    };

    const result = await prisma.vehicle.upsert({
      where: { id: (data.id && data.id !== "new") ? data.id : "new" },
      update: dbData,
      create: dbData,
    });
    revalidatePath("/admin/vehicles");
    revalidatePath("/kendaraan");
    revalidatePath("/destinasi");
    revalidatePath("/");
    return result;
  } catch (error) {
    return handleError(error, "Gagal menyimpan kendaraan");
  }
}

export async function deleteVehicle(id: string) {
  await requireSuperAdmin();
  try {
    await prisma.vehicle.delete({ where: { id } });
    revalidatePath("/admin/vehicles");
    revalidatePath("/kendaraan");
    revalidatePath("/destinasi");
    revalidatePath("/");
  } catch (error) {
    return handleError(error, "Gagal menghapus kendaraan");
  }
}

// --- Gallery ---
export async function saveGalleryItem(rawData: any) {
  await requireSuperAdmin();
  try {
    const isNew = !rawData.id || rawData.id === "new";
    const dbData = {
      title: rawData.title || "",
      location: rawData.location || "",
      imageUrl: rawData.imageUrl || null,
      status: rawData.status || "Active",
    };

    const result = await prisma.galleryItem.upsert({
      where: { id: (rawData.id && rawData.id !== "new") ? rawData.id : "new" },
      update: dbData,
      create: dbData,
    });
    revalidatePath("/admin/gallery");
    revalidatePath("/galeri");
    revalidatePath("/about");
    revalidatePath("/");
    return result;
  } catch (error) {
    return handleError(error, "Gagal menyimpan foto galeri");
  }
}

export async function deleteGalleryItem(id: string) {
  await requireSuperAdmin();
  try {
    await prisma.galleryItem.delete({ where: { id } });
    revalidatePath("/admin/gallery");
    revalidatePath("/galeri");
    revalidatePath("/about");
    revalidatePath("/");
  } catch (error) {
    return handleError(error, "Gagal menghapus foto galeri");
  }
}

// --- Invoices ---
export async function saveInvoice(rawData: any) {
  const actor = await requireStaffAdmin();
  try {
    const data = InvoiceSchema.parse(rawData);
    const isNew = !rawData.id || rawData.id === "new" || rawData.id === "";
    
    const invoiceData = {
      invoiceNumber: data.invoiceNumber,
      customerName: data.customerName,
      customerPhone: data.customerPhone || null,
      customerEmail: data.customerEmail || null,
      invoiceDate: new Date(data.invoiceDate),
      dueDate: data.dueDate ? new Date(data.dueDate) : new Date(),
      status: data.status,
      paymentMethod: data.paymentMethod || "",
      currency: data.currency || "IDR",
      paymentType: rawData.paymentType || "Full Payment",
      dpAmount: data.dpAmount || 0,
      dpDate: data.dpDate ? new Date(data.dpDate) : null,
      remainingAmount: data.remainingAmount || 0,
      paidFull: data.paidFull || false,
      paidRemainingDate: data.paidRemainingDate ? new Date(data.paidRemainingDate) : null,
      paidRemainingAmount: data.paidRemainingAmount || 0,
      notes: rawData.notes || "",
      subtotal: rawData.subtotal || 0,
      discount: data.discount || 0,
      tax: data.tax || 0,
      grandTotal: data.grandTotal || 0,
      totalExpense: rawData.totalExpense || 0,
      netProfit: rawData.netProfit || 0,
      items: {
        create: rawData.items.map((item: any) => ({
          type: item.type || item.itemType,
          name: item.name || item.itemName,
          description: item.description || "",
          quantity: item.quantity,
          price: item.price,
          subtotal: item.subtotal,
        })),
      },
    };

    let savedId = rawData.id;
    let savedResult: any;

    if (!isNew) {
      await prisma.invoiceItem.deleteMany({ where: { invoiceId: rawData.id } });
      savedResult = await prisma.invoice.update({
        where: { id: rawData.id },
        data: invoiceData,
      });
      revalidatePath("/admin/invoice/list");
      revalidatePath(`/admin/invoice/${rawData.id}`);
    } else {
      savedResult = await prisma.invoice.create({
        data: invoiceData,
      });
      savedId = savedResult?.id;
      revalidatePath("/admin/invoice/list");
    }

    // Sync with Booking & Agreement (status, payment, and cancellation)
    const paySummary = deriveInvoicePaymentSummary({
      status: data.status,
      paymentType: rawData.paymentType,
      dpAmount: data.dpAmount,
      paidFull: data.paidFull,
      paidRemainingAmount: data.paidRemainingAmount,
      grandTotal: data.grandTotal,
    });

    const vehicleItem = (rawData.items || []).find(
      (item: any) => (item.type || item.itemType) === "Kendaraan"
    );
    const deliveryFee = (rawData.items || [])
      .filter((item: any) => (item.type || item.itemType) === "Ongkir")
      .reduce(
        (sum: number, item: any) =>
          sum + (Number(item.subtotal) || Number(item.price) * Number(item.quantity) || 0),
        0
      );

    const vehicleServiceMode = vehicleItem
      ? extractDriverModeFromDescription(vehicleItem.description)
      : "self_drive";

    if (savedId) {
      const existingBookings = await listBookings();
      const matchedBooking = existingBookings.find(
        (b) =>
          b.invoiceId === savedId ||
          b.bookingCode === data.invoiceNumber ||
          b.invoiceNumber === data.invoiceNumber
      );

      if (matchedBooking) {
        const isBackupItem = (vehicleItem?.description || "")
          .toLowerCase()
          .includes("unit cadangan");
        let nextVehicleId = isBackupItem ? "__backup__" : matchedBooking.vehicleId;
        const nextVehicleName =
          (vehicleItem ? vehicleItem.name || vehicleItem.itemName : undefined) ||
          matchedBooking.vehicleName;
        if (
          !isBackupItem &&
          nextVehicleName &&
          nextVehicleName.trim().toLowerCase() !==
            (matchedBooking.vehicleName || "").trim().toLowerCase()
        ) {
          const matchedVeh = await prisma.vehicle.findFirst({
            where: { name: nextVehicleName },
          });
          if ((matchedVeh as any)?.id) {
            nextVehicleId = (matchedVeh as any).id;
          }
        }

        await updateBooking(matchedBooking.id, {
          status: paySummary.isCancelled ? "Cancelled" : matchedBooking.status,
          paymentStatus: paySummary.paymentStatus,
          paidAmount: paySummary.paidAmount,
          customerName: data.customerName || matchedBooking.customerName,
          customerPhone: data.customerPhone || matchedBooking.customerPhone,
          vehicleId: nextVehicleId,
          vehicleName: nextVehicleName,
          durationDays: vehicleItem
            ? Math.max(1, Number(vehicleItem.quantity || 1))
            : matchedBooking.durationDays,
          dailyRate: vehicleItem
            ? Number(vehicleItem.price ?? matchedBooking.dailyRate ?? 0)
            : matchedBooking.dailyRate,
          totalPrice: Number(data.grandTotal ?? matchedBooking.totalPrice ?? 0),
          serviceMode: vehicleItem ? vehicleServiceMode : matchedBooking.serviceMode,
          deliveryLocation:
            rawData.deliveryLocation?.trim() || matchedBooking.deliveryLocation,
          mapsUrl:
            rawData.mapsUrl !== undefined
              ? rawData.mapsUrl?.trim() || null
              : matchedBooking.mapsUrl,
          startDate: rawData.rentalStartDate || matchedBooking.startDate,
          endDate: rawData.rentalEndDate || matchedBooking.endDate,
          pickupTime: rawData.pickupTime || matchedBooking.pickupTime,
          returnTime: rawData.returnTime || matchedBooking.returnTime,
          notes: rawData.notes !== undefined ? rawData.notes?.trim() || null : matchedBooking.notes,
          invoiceId: savedId,
          invoiceNumber: data.invoiceNumber,
        });
      } else if (vehicleItem && !paySummary.isCancelled) {
        const startIso =
          rawData.rentalStartDate || invoiceData.invoiceDate.toISOString().split("T")[0];
        const qty = Math.max(1, Number(vehicleItem.quantity || 1));
        let endIso =
          rawData.rentalEndDate || invoiceData.dueDate.toISOString().split("T")[0];
        if (endIso <= startIso) {
          const endObj = new Date(`${startIso}T12:00:00.000Z`);
          endObj.setUTCDate(endObj.getUTCDate() + qty);
          endIso = endObj.toISOString().split("T")[0];
        }
        const isBackupItem = (vehicleItem.description || "")
          .toLowerCase()
          .includes("unit cadangan");
        const matchedVeh = isBackupItem
          ? null
          : await prisma.vehicle.findFirst({
              where: { name: vehicleItem.name || vehicleItem.itemName || "" },
            });
        await createBooking({
          bookingCode: data.invoiceNumber,
          status: "Approved",
          paymentStatus: paySummary.paymentStatus,
          paidAmount: paySummary.paidAmount,
          serviceMode: vehicleServiceMode,
          customerName: data.customerName,
          customerPhone: data.customerPhone || "-",
          deliveryLocation:
            rawData.deliveryLocation?.trim() || rawData.notes?.trim() || "Sesuai kesepakatan",
          mapsUrl: rawData.mapsUrl?.trim() || null,
          vehicleId: isBackupItem ? "__backup__" : (matchedVeh as any)?.id || "",
          vehicleName: vehicleItem.name || vehicleItem.itemName || "",
          startDate: startIso,
          pickupTime: rawData.pickupTime || "09:00",
          endDate: endIso,
          returnTime: rawData.returnTime || "09:00",
          durationDays: qty,
          dailyRate: Number(vehicleItem.price || 0),
          totalPrice: Number(data.grandTotal || vehicleItem.subtotal || 0),
          notes: rawData.notes?.trim() || null,
          invoiceId: savedId,
          invoiceNumber: data.invoiceNumber,
        });
      }

      const { list } = await listContracts({ all: true });
      const linked = list.find(
        (c) =>
          (c.data.invoiceId && c.data.invoiceId === savedId) ||
          c.data.invoiceNumber === data.invoiceNumber
      );
      if (linked) {
        const extractedPlate = vehicleItem
          ? extractPlateFromDescription(vehicleItem.description)
          : "";
        const nextDailyRate = vehicleItem
          ? Number(vehicleItem.price ?? linked.data.dailyRate ?? 0)
          : linked.data.dailyRate;
        const nextDays = vehicleItem
          ? Math.max(1, Number(vehicleItem.quantity ?? linked.data.durationDays ?? 1))
          : linked.data.durationDays;
        const nextDiscount = Number(data.discount ?? linked.data.discount ?? 0);
        const nextAdditionalCharge = deliveryFee > 0 ? deliveryFee : linked.data.additionalCharge || 0;
        const nextPaidNow =
          paySummary.paymentStatus === "Paid"
            ? Number(data.grandTotal || 0) ||
              Math.max(0, nextDailyRate * nextDays + nextAdditionalCharge - nextDiscount)
            : paySummary.paymentStatus === "DP" || paySummary.isCancelled
              ? paySummary.paidAmount
              : linked.data.amountPaidNow;

        const financials = calculateRentalFinancials({
          startDate: rawData.rentalStartDate || linked.data.startDate,
          startTime: rawData.pickupTime || linked.data.startTime,
          endDate: rawData.rentalEndDate || linked.data.endDate,
          endTime: rawData.returnTime || linked.data.endTime,
          dailyRate: nextDailyRate,
          additionalCharge: nextAdditionalCharge,
          discount: nextDiscount,
          deposit: linked.data.deposit || 0,
          amountPaidNow: nextPaidNow,
        });

        const nextContractVehName =
          (vehicleItem ? vehicleItem.name || vehicleItem.itemName : undefined) ||
          linked.data.vehicleName;
        let linkedVehicleId = linked.data.vehicleId || "";
        if (vehicleItem) {
          const isBackupContractItem = (vehicleItem.description || "")
            .toLowerCase()
            .includes("unit cadangan");
          if (isBackupContractItem) {
            linkedVehicleId = "__backup__";
          } else {
            const vehRow = await prisma.vehicle.findFirst({
              where: { name: nextContractVehName },
            });
            if (vehRow?.id) {
              linkedVehicleId = vehRow.id;
            } else if (
              (linked.data.vehicleName || "").trim().toLowerCase() !==
              nextContractVehName.trim().toLowerCase()
            ) {
              linkedVehicleId = "";
            }
          }
        }
        const sameContractVeh =
          (linked.data.vehicleName || "").trim().toLowerCase() ===
          nextContractVehName.trim().toLowerCase();

        await updateContract(linked.id, {
          ...linked.data,
          invoiceId: savedId,
          invoiceNumber: data.invoiceNumber,
          renterName: data.customerName || linked.data.renterName,
          phone: data.customerPhone ?? linked.data.phone,
          email: data.customerEmail ?? linked.data.email,
          deliveryLocation:
            rawData.deliveryLocation?.trim() || linked.data.deliveryLocation,
          address: linked.data.address || rawData.deliveryLocation?.trim() || "",
          mapsUrl:
            rawData.mapsUrl !== undefined
              ? rawData.mapsUrl?.trim() || ""
              : linked.data.mapsUrl,
          startDate: rawData.rentalStartDate || linked.data.startDate,
          endDate: rawData.rentalEndDate || linked.data.endDate,
          startTime: rawData.pickupTime || linked.data.startTime,
          endTime: rawData.returnTime || linked.data.endTime,
          vehicleId: linkedVehicleId,
          vehicleName: nextContractVehName,
          policeNumber:
            extractedPlate || (sameContractVeh ? linked.data.policeNumber : ""),
          dailyRate: nextDailyRate,
          additionalCharge: nextAdditionalCharge,
          discount: nextDiscount,
          amountPaidNow: nextPaidNow,
          cancelled: paySummary.isCancelled,
          ...financials,
        });
      } else if (vehicleItem && vehicleServiceMode !== "with_driver" && !paySummary.isCancelled) {
        const extractedPlate = extractPlateFromDescription(vehicleItem.description);
        const startIso =
          rawData.rentalStartDate || invoiceData.invoiceDate.toISOString().split("T")[0];
        const qty = Math.max(1, Number(vehicleItem.quantity || 1));
        let endIso =
          rawData.rentalEndDate || invoiceData.dueDate.toISOString().split("T")[0];
        if (endIso < startIso) {
          const endObj = new Date(`${startIso}T12:00:00.000Z`);
          endObj.setUTCDate(endObj.getUTCDate() + qty);
          endIso = endObj.toISOString().split("T")[0];
        }
        const isBackupItem = (vehicleItem.description || "")
          .toLowerCase()
          .includes("unit cadangan");
        const matchedVeh = isBackupItem
          ? null
          : await prisma.vehicle.findFirst({
              where: { name: vehicleItem.name || vehicleItem.itemName || "" },
            });
        const nextDailyRate = Number(vehicleItem.price ?? 0);
        const nextDiscount = Number(data.discount ?? 0);
        const nextPaidNow =
          paySummary.paymentStatus === "Paid"
            ? Number(data.grandTotal || 0)
            : paySummary.paymentStatus === "DP"
              ? paySummary.paidAmount
              : 0;

        await createContract(
          buildContractDataFromInvoiceOrBooking({
            invoiceId: savedId,
            invoiceNumber: data.invoiceNumber,
            customerName: data.customerName,
            customerPhone: data.customerPhone || "",
            customerEmail: data.customerEmail || "",
            deliveryLocation:
              rawData.deliveryLocation?.trim() || rawData.notes?.trim() || "",
            mapsUrl: rawData.mapsUrl?.trim() || "",
            vehicleId: isBackupItem ? "__backup__" : (matchedVeh as any)?.id || "",
            vehicleName: vehicleItem.name || vehicleItem.itemName || "",
            policeNumber: extractedPlate,
            startDate: startIso,
            startTime: rawData.pickupTime || "09:00",
            endDate: endIso,
            endTime: rawData.returnTime || "09:00",
            dailyRate: nextDailyRate,
            additionalCharge: deliveryFee > 0 ? deliveryFee : 0,
            discount: nextDiscount,
            amountPaidNow: nextPaidNow,
          })
        );
      }
    }

    await logActivity({
      actor: actor as any,
      action:
        data.status === "Cancelled"
          ? "Batalkan Invoice"
          : isNew
            ? "Buat Invoice"
            : "Edit Invoice",
      module: "Invoice",
      detail: `${data.invoiceNumber} • ${data.customerName} (Rp ${Number(data.grandTotal || 0).toLocaleString("id-ID")})`,
      targetId: savedId || null,
    });

    revalidatePath("/admin/bookings");
    revalidatePath("/admin/bookings/schedule");
    revalidatePath("/admin/agreement");
    revalidatePath("/admin/agreement/schedule");
    revalidatePath("/admin/reports");
    revalidatePath("/kendaraan");
    return savedResult || { id: savedId, invoiceNumber: data.invoiceNumber };
  } catch (error) {
    return handleError(error, "Gagal menyimpan invoice");
  }
}

export async function deleteInvoice(id: string) {
  const actor = await requireStaffAdmin();
  try {
    const existing: any = await prisma.invoice.findUnique({ where: { id } }).catch(() => null);
    await prisma.invoice.delete({ where: { id } });

    const invNum = existing?.invoiceNumber;
    const allBookings = await listBookings().catch(() => []);
    for (const b of allBookings) {
      if (
        b.invoiceId === id ||
        (invNum && (b.invoiceNumber === invNum || b.bookingCode === invNum))
      ) {
        await deleteBooking(b.id).catch(() => false);
        if (b.vehicleId) {
          revalidatePath(`/kendaraan/${b.vehicleId}`);
        }
      }
    }

    const contractsRes = await listContracts({ all: true }).catch(() => ({ list: [] as any[] }));
    for (const c of contractsRes.list) {
      if (c.data?.invoiceId === id || (invNum && c.data?.invoiceNumber === invNum)) {
        await deleteContract(c.id).catch(() => false);
      }
    }

    await logActivity({
      actor: actor as any,
      action: "Hapus Invoice",
      module: "Invoice",
      detail: existing ? `${existing.invoiceNumber} • ${existing.customerName}` : id,
      targetId: id,
    });
    revalidatePath("/admin/invoice/list");
    revalidatePath("/admin/bookings");
    revalidatePath("/admin/bookings/schedule");
    revalidatePath("/admin/agreement");
    revalidatePath("/admin/agreement/schedule");
    revalidatePath("/kendaraan");
  } catch (error) {
    return handleError(error, "Gagal menghapus invoice");
  }
}

export async function getInvoiceById(id: string) {
  await requireStaffAdmin();
  try {
    const invoice: any = await prisma.invoice.findUnique({
      where: { id },
      include: { items: true, expenses: true },
    });
    if (!invoice) return null;
    const [allBookings, contractsResult] = await Promise.all([
      listBookings(),
      listContracts({ all: true }).catch(() => ({ list: [], total: 0 })),
    ]);
    const linked = allBookings.find(
      (b) => b.invoiceId === invoice.id || b.invoiceNumber === invoice.invoiceNumber
    );
    const contract = contractsResult.list.find(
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
    const items = Array.isArray(invoice.items) ? invoice.items : [];
    const hasLateItem = items.some(
      (it: any) => it.type === "Denda" || it.itemType === "Denda"
    );
    let pendingLateFee = 0;
    let lateNote = "";
    if (invoice.status !== "Cancelled" && !hasLateItem && contract && !contract.data.cancelled) {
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
    return {
      ...invoice,
      deliveryLocation: linked?.deliveryLocation || "",
      mapsUrl: linked?.mapsUrl || "",
      rentalStartDate: linked?.startDate || "",
      rentalEndDate: linked?.endDate || "",
      pickupTime: linked?.pickupTime || "09:00",
      returnTime: linked?.returnTime || "09:00",
      contractId: contract?.id || null,
      pendingLateFee,
      lateNote,
    };
  } catch (error) {
    return handleError(error, "Gagal mengambil data invoice");
  }
}

// --- Expenses ---
export async function saveExpense(rawData: any) {
  const actor = await requireStaffAdmin();
  try {
    const data = ExpenseSchema.parse(rawData);
    const isNew = !rawData.id || String(rawData.id).length < 10;
    
    const expenseData = {
      name: data.name,
      category: data.category,
      amount: data.amount,
      date: new Date(data.date),
      notes: rawData.notes || "",
    };

    const result = await prisma.expense.upsert({
      where: { id: (rawData.id && String(rawData.id).length >= 10) ? String(rawData.id) : "new" },
      update: expenseData,
      create: {
        ...expenseData,
        invoiceId: data.invoiceId,
      },
    });
    
    // Recalculate totals
    const invoice = await prisma.invoice.findUnique({
      where: { id: data.invoiceId },
      include: { expenses: true },
    });
    if (invoice) {
      const totalExpense = invoice.expenses.reduce((sum, e) => sum + e.amount, 0);
      const netProfit = invoice.grandTotal - totalExpense;
      await prisma.invoice.update({
        where: { id: data.invoiceId },
        data: { totalExpense, netProfit },
      });
    }

    await logActivity({
      actor: actor as any,
      action: isNew ? "Tambah Expense" : "Edit Expense",
      module: "Expense",
      detail: `${data.name} (Rp ${Number(data.amount || 0).toLocaleString("id-ID")})`,
      targetId: (result as any)?.id || null,
    });

    revalidatePath("/admin/invoice/expense");
    revalidatePath("/admin/invoice/list");
    return result;
  } catch (error) {
    return handleError(error, "Gagal menyimpan pengeluaran");
  }
}

export async function deleteExpense(id: string, invoiceId: string) {
  const actor = await requireStaffAdmin();
  try {
    await prisma.expense.delete({ where: { id } });
    await logActivity({
      actor: actor as any,
      action: "Hapus Expense",
      module: "Expense",
      detail: `Expense ID: ${id} (Invoice: ${invoiceId})`,
      targetId: id,
    });
    
    const invoice = await prisma.invoice.findUnique({
      where: { id: invoiceId },
      include: { expenses: true },
    });
    if (invoice) {
      const totalExpense = invoice.expenses.reduce((sum, e) => sum + e.amount, 0);
      const netProfit = invoice.grandTotal - totalExpense;
      await prisma.invoice.update({
        where: { id: invoiceId },
        data: { totalExpense, netProfit },
      });
    }

    revalidatePath("/admin/invoice/expense");
    revalidatePath("/admin/invoice/list");
  } catch (error) {
    return handleError(error, "Gagal menghapus pengeluaran");
  }
}

