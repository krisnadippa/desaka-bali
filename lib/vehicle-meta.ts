export interface VehicleMeta {
  plateNumbers: string[];
  monthlyPrice: number;
  locationSettings: any[];
}

export function formatPlateNumber(raw: string): string {
  const cleaned = String(raw || "").trim().toUpperCase().replace(/\s+/g, "");
  if (!cleaned) return "";
  const full = cleaned.match(/^([A-Z]{1,2})(\d{1,4})([A-Z]{0,3})$/);
  if (full) {
    return [full[1], full[2], full[3]].filter(Boolean).join(" ");
  }
  const noPrefix = cleaned.match(/^(\d{1,4})([A-Z]{1,3})$/);
  if (noPrefix) {
    return `${noPrefix[1]} ${noPrefix[2]}`;
  }
  const fallback = cleaned.match(/^([A-Z]{1,2})(\d+)([A-Z]*)$/);
  if (fallback) {
    return [fallback[1], fallback[2], fallback[3]].filter(Boolean).join(" ");
  }
  return String(raw || "").trim().toUpperCase();
}

export function parseVehicleMeta(priceSettings?: string | any[] | null): VehicleMeta {
  let raw: any[] = [];
  if (typeof priceSettings === "string" && priceSettings.trim()) {
    try {
      const parsed = JSON.parse(priceSettings);
      if (Array.isArray(parsed)) raw = parsed;
    } catch {
      raw = [];
    }
  } else if (Array.isArray(priceSettings)) {
    raw = priceSettings;
  }

  const metaObj = raw.find((item) => item && item.__meta === true);
  const locationSettings = raw.filter((item) => !item || item.__meta !== true);

  const plateNumbers = Array.isArray(metaObj?.plateNumbers)
    ? metaObj.plateNumbers.map((p: any) => formatPlateNumber(String(p || ""))).filter(Boolean)
    : [];
  const monthlyPrice = Number(metaObj?.monthlyPrice || 0) || 0;

  return {
    plateNumbers,
    monthlyPrice,
    locationSettings,
  };
}

export function serializeVehiclePriceSettings(
  priceSettings: string | any[] | null | undefined,
  updates: { plateNumbers?: string[]; monthlyPrice?: number }
): string {
  const current = parseVehicleMeta(priceSettings);
  const nextPlates =
    updates.plateNumbers !== undefined
      ? updates.plateNumbers.map((p) => formatPlateNumber(p))
      : current.plateNumbers;
  const nextMonthly =
    updates.monthlyPrice !== undefined ? Number(updates.monthlyPrice || 0) : current.monthlyPrice;

  return JSON.stringify([
    ...current.locationSettings,
    {
      __meta: true,
      plateNumbers: nextPlates,
      monthlyPrice: nextMonthly,
    },
  ]);
}

export function extractPlateFromDescription(description?: string | null): string {
  if (!description) return "";
  const match = description.match(/\[Plat:\s*([^\]]+)\]/i);
  return match ? match[1].trim() : "";
}

export function upsertPlateInDescription(description: string | undefined | null, plate: string): string {
  const cleaned = (description || "").replace(/\s*\[Plat:\s*[^\]]+\]/gi, "").trim();
  const trimmedPlate = plate.trim();
  if (!trimmedPlate) return cleaned;
  return cleaned ? `${cleaned} [Plat: ${trimmedPlate}]` : `[Plat: ${trimmedPlate}]`;
}

export type VehicleServiceMode = "self_drive" | "with_driver";

export function extractDriverModeFromDescription(description?: string | null): VehicleServiceMode {
  if (!description) return "self_drive";
  if (/\[Dengan Driver\]/i.test(description)) return "with_driver";
  return "self_drive";
}

export function upsertDriverModeInDescription(
  description: string | undefined | null,
  mode: VehicleServiceMode
): string {
  const cleaned = (description || "")
    .replace(/\s*\[(Dengan Driver|Lepas Kunci)\]/gi, "")
    .trim();
  const tag = mode === "with_driver" ? "[Dengan Driver]" : "[Lepas Kunci]";
  return cleaned ? `${cleaned} ${tag}` : tag;
}

export function getVehicleModePrices(veh: {
  pricePerDay?: number | null;
  discount?: number | null;
  driverIncluded?: boolean | null;
  priceSettings?: string | any[] | null;
}): {
  selfDrivePrice: number;
  withDriverPrice: number;
} {
  const applyPct = (price: number, disc?: number | null) => {
    const pct = Number(disc || 0);
    if (pct > 0 && pct <= 100) return Math.round(price * (1 - pct / 100));
    return price;
  };

  const { locationSettings } = parseVehicleMeta(veh.priceSettings);
  const selfPrices: number[] = [];
  const driverPrices: number[] = [];

  for (const s of locationSettings) {
    if (s?.isActive === false) continue;
    const disc = Number(s?.discount || 0);
    if (Number(s?.priceSelfDrive) > 0) {
      selfPrices.push(applyPct(Number(s.priceSelfDrive), disc));
    }
    if (Number(s?.priceWithDriver) > 0) {
      driverPrices.push(applyPct(Number(s.priceWithDriver), disc));
    }
  }

  const baseFallback = applyPct(Number(veh.pricePerDay || 0), veh.discount);
  const selfDrivePrice =
    selfPrices.length > 0
      ? Math.min(...selfPrices)
      : !veh.driverIncluded
        ? baseFallback
        : 0;
  const withDriverPrice =
    driverPrices.length > 0
      ? Math.min(...driverPrices)
      : veh.driverIncluded
        ? baseFallback
        : 0;

  return { selfDrivePrice, withDriverPrice };
}

export function getVehicleDisplaySummary(veh: {
  pricePerDay?: number | null;
  discount?: number | null;
  driverIncluded?: boolean | null;
  priceSettings?: string | any[] | null;
}): {
  rawPrice: number;
  finalPrice: number;
  discountPct: number;
} {
  const { locationSettings } = parseVehicleMeta(veh.priceSettings);
  const activeSettings = locationSettings.filter((s) => s?.isActive !== false);
  const candidates: { raw: number; disc: number; final: number }[] = [];

  for (const s of activeSettings) {
    const disc = Math.max(0, Math.min(100, Number(s?.discount || 0)));
    for (const raw of [Number(s?.priceSelfDrive || 0), Number(s?.priceWithDriver || 0)]) {
      if (raw > 0) {
        const final = disc > 0 ? Math.round(raw * (1 - disc / 100)) : raw;
        candidates.push({ raw, disc, final });
      }
    }
  }

  if (candidates.length > 0) {
    candidates.sort((a, b) => a.final - b.final);
    const best = candidates[0];
    const fallbackDisc = Math.max(0, Math.min(100, Number(veh.discount || 0)));
    const effectiveDisc = best.disc > 0 ? best.disc : fallbackDisc;
    const effectiveFinal =
      best.disc > 0
        ? best.final
        : effectiveDisc > 0
          ? Math.round(best.raw * (1 - effectiveDisc / 100))
          : best.raw;
    return {
      rawPrice: best.raw,
      finalPrice: effectiveFinal,
      discountPct: effectiveDisc,
    };
  }

  const rawPrice = Number(veh.pricePerDay || 0);
  const discountPct = Math.max(0, Math.min(100, Number(veh.discount || 0)));
  const finalPrice =
    discountPct > 0 ? Math.round(rawPrice * (1 - discountPct / 100)) : rawPrice;
  return { rawPrice, finalPrice, discountPct };
}

export function add12HoursToTime(time: string): { time: string; crossesMidnight: boolean } {
  const [hStr, mStr] = (time || "09:00").split(":");
  const h = Number(hStr);
  const m = Number(mStr);
  const safeH = Number.isFinite(h) ? h : 9;
  const safeM = Number.isFinite(m) ? m : 0;
  const total = safeH + 12;
  const crossesMidnight = total >= 24;
  const finalH = crossesMidnight ? total - 24 : total;
  return {
    time: `${String(finalH).padStart(2, "0")}:${String(safeM).padStart(2, "0")}`,
    crossesMidnight,
  };
}

export function computeServiceDays(
  startDate: string,
  endDate: string,
  serviceMode: VehicleServiceMode,
  pickupTime = "09:00",
  returnTime = "21:00"
): number {
  if (!startDate) return 1;
  if (!endDate || endDate <= startDate) return 1;
  const s = new Date(`${startDate}T00:00:00`);
  const e = new Date(`${endDate}T00:00:00`);
  if (Number.isNaN(s.getTime()) || Number.isNaN(e.getTime())) return 1;
  const diffDays = Math.round((e.getTime() - s.getTime()) / (1000 * 60 * 60 * 24));
  if (serviceMode === "with_driver") {
    const { crossesMidnight, time: plus12 } = add12HoursToTime(pickupTime);
    if (crossesMidnight && diffDays === 1 && returnTime <= plus12) {
      return 1;
    }
    return Math.max(1, diffDays + 1);
  }
  return Math.max(1, diffDays);
}

function parseTimeToMinutes(time: string, fallback = "09:00"): number {
  const norm = (time || fallback).trim().replace(".", ":").slice(0, 5);
  const [hStr, mStr] = norm.split(":");
  const h = Number(hStr);
  const m = Number(mStr);
  return (Number.isFinite(h) ? h : 9) * 60 + (Number.isFinite(m) ? m : 0);
}

export function computeBookingOvertimeFee(params: {
  startDate: string;
  endDate: string;
  pickupTime: string;
  returnTime: string;
  dailyRate: number;
  serviceMode: VehicleServiceMode;
}): {
  extraHours: number;
  overtimeFee: number;
  breakdownText: string;
  expectedReturnTime: string;
} {
  const { startDate, endDate, pickupTime, returnTime, dailyRate, serviceMode } = params;
  const safeRate = Math.max(0, Number(dailyRate || 0));
  const pNorm = (pickupTime || "09:00").trim().replace(".", ":").slice(0, 5);
  const rNorm = (returnTime || pNorm).trim().replace(".", ":").slice(0, 5);

  if (!startDate) {
    return { extraHours: 0, overtimeFee: 0, breakdownText: "", expectedReturnTime: pNorm };
  }

  const pMins = parseTimeToMinutes(pNorm, "09:00");
  const rMins = parseTimeToMinutes(rNorm, pNorm);
  let extraHours = 0;
  let expectedReturnTime = pNorm;

  if (serviceMode === "with_driver") {
    const { time: plus12, crossesMidnight } = add12HoursToTime(pNorm);
    expectedReturnTime = plus12;
    const expMins = parseTimeToMinutes(plus12, "21:00");
    if (!crossesMidnight) {
      if (rMins > expMins) {
        extraHours = Math.ceil((rMins - expMins) / 60);
      } else if (rMins < pMins) {
        // Lewat tengah malam (mis. jam 00:00 / 01:00 setelah batas 21:00)
        extraHours = Math.ceil((24 * 60 - expMins + rMins) / 60);
      }
    } else if (endDate && endDate > startDate && rMins > expMins && rMins < pMins) {
      extraHours = Math.ceil((rMins - expMins) / 60);
    }
  } else {
    expectedReturnTime = pNorm;
    if (endDate && endDate > startDate && rMins > pMins) {
      extraHours = Math.ceil((rMins - pMins) / 60);
    }
  }

  if (extraHours <= 0) {
    return { extraHours: 0, overtimeFee: 0, breakdownText: "", expectedReturnTime };
  }

  const overtimeFee =
    extraHours > 6 ? safeRate : Math.round(extraHours * 0.1 * safeRate);
  const breakdownText =
    extraHours > 6
      ? `Kelebihan ${extraHours} jam (> 6 jam = +1 hari sewa)`
      : `Kelebihan ${extraHours} jam (${extraHours} × 10% tarif harian)`;

  return {
    extraHours,
    overtimeFee,
    breakdownText,
    expectedReturnTime,
  };
}
