export interface VehicleMeta {
  plateNumbers: string[];
  monthlyPrice: number;
  locationSettings: any[];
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
    ? metaObj.plateNumbers.map((p: any) => String(p || "").trim()).filter(Boolean)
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
      ? updates.plateNumbers.map((p) => p.trim())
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
