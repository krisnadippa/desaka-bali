export interface BookedDateRange {
  startDate: string;
  endDate: string;
  startTime?: string;
  endTime?: string;
}

export function normalizeTime(timeStr?: string, fallback = "09:00"): string {
  if (!timeStr) return fallback;
  const cleaned = timeStr.trim().replace(".", ":");
  const match = cleaned.match(/^(\d{1,2}):(\d{2})/);
  if (!match) return fallback;
  const hh = String(Math.min(23, Math.max(0, Number(match[1])))).padStart(2, "0");
  const mm = String(Math.min(59, Math.max(0, Number(match[2])))).padStart(2, "0");
  return `${hh}:${mm}`;
}

function toTimestampKey(dateStr: string, timeStr: string): string {
  return `${dateStr}T${normalizeTime(timeStr)}`;
}

function getRangeBounds(r: BookedDateRange): { startKey: string; endKey: string } {
  const startTime = normalizeTime(r.startTime, "09:00");
  const endTime = normalizeTime(r.endTime, "09:00");
  const startKey = toTimestampKey(r.startDate, startTime);
  let endKey = toTimestampKey(r.endDate, endTime);
  if (endKey <= startKey) {
    // Fallback: same-day or invalid end -> treat as occupying until end of endDate
    endKey = `${r.endDate}T23:59`;
  }
  return { startKey, endKey };
}

/**
 * Date-level occupancy (used when no specific pickup/return time is selected yet).
 * A rental from `startDate` to `endDate` occupies `startDate <= iso < endDate`.
 * Same-day rentals (`startDate === endDate`) occupy that single date.
 */
export function isRangeOccupyingDate(range: BookedDateRange, iso: string): boolean {
  if (!range.startDate || !range.endDate || !iso) return false;
  if (range.startDate === range.endDate) {
    return iso === range.startDate;
  }
  return range.startDate <= iso && iso < range.endDate;
}

export function getBookedCountForDate(ranges: BookedDateRange[], iso: string): number {
  let count = 0;
  for (const r of ranges) {
    if (isRangeOccupyingDate(r, iso)) {
      count += 1;
    }
  }
  return count;
}

export function getRemainingUnitsForDate(
  ranges: BookedDateRange[],
  totalUnits: number,
  iso: string
): number {
  const safeTotal = Math.max(1, totalUnits || 1);
  return Math.max(0, safeTotal - getBookedCountForDate(ranges, iso));
}

function toIsoDate(year: number, monthIndex: number, day: number): string {
  const mm = String(monthIndex + 1).padStart(2, "0");
  const dd = String(day).padStart(2, "0");
  return `${year}-${mm}-${dd}`;
}

/**
 * Computes minimum remaining units across `[startDate, endDate)` at date granularity.
 */
export function getMinRemainingInRange(
  ranges: BookedDateRange[],
  totalUnits: number,
  startDate: string,
  endDate?: string
): number {
  const safeTotal = Math.max(1, totalUnits || 1);
  if (!startDate || !/^\d{4}-\d{2}-\d{2}$/.test(startDate)) return safeTotal;

  const hasSeparateEnd = Boolean(
    endDate && /^\d{4}-\d{2}-\d{2}$/.test(endDate) && endDate > startDate
  );

  if (!hasSeparateEnd) {
    return getRemainingUnitsForDate(ranges, safeTotal, startDate);
  }

  const start = new Date(`${startDate}T00:00:00`);
  const end = new Date(`${endDate}T00:00:00`);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return safeTotal;

  let minRem = safeTotal;
  const cur = new Date(start);
  while (cur < end) {
    const iso = toIsoDate(cur.getFullYear(), cur.getMonth(), cur.getDate());
    minRem = Math.min(minRem, getRemainingUnitsForDate(ranges, safeTotal, iso));
    cur.setDate(cur.getDate() + 1);
  }
  return minRem;
}

export function isRangeAvailable(
  ranges: BookedDateRange[],
  totalUnits: number,
  startDate: string,
  endDate?: string
): boolean {
  return getMinRemainingInRange(ranges, totalUnits, startDate, endDate) > 0;
}

/**
 * Exact date+time sweep over `[reqStartKey, reqEndKey)`.
 * Returns minimum remaining units across every moment in the requested window.
 */
export function getMinRemainingWithTime(
  ranges: BookedDateRange[],
  totalUnits: number,
  startDate: string,
  pickupTime: string,
  endDate: string,
  returnTime: string
): number {
  const safeTotal = Math.max(1, totalUnits || 1);
  if (!startDate || !/^\d{4}-\d{2}-\d{2}$/.test(startDate)) return safeTotal;

  const effEnd = endDate && /^\d{4}-\d{2}-\d{2}$/.test(endDate) && endDate >= startDate ? endDate : startDate;
  const reqStartKey = toTimestampKey(startDate, normalizeTime(pickupTime, "09:00"));
  let reqEndKey = toTimestampKey(effEnd, normalizeTime(returnTime, "09:00"));
  if (reqEndKey <= reqStartKey) {
    reqEndKey = `${effEnd}T23:59`;
  }

  const bounds = ranges
    .filter((r) => r.startDate && r.endDate)
    .map(getRangeBounds);

  const checkPoints = new Set<string>([reqStartKey]);
  for (const b of bounds) {
    if (b.startKey > reqStartKey && b.startKey < reqEndKey) {
      checkPoints.add(b.startKey);
    }
    if (b.endKey > reqStartKey && b.endKey < reqEndKey) {
      checkPoints.add(b.endKey);
    }
  }

  let maxConcurrent = 0;
  for (const pt of checkPoints) {
    let active = 0;
    for (const b of bounds) {
      if (b.startKey <= pt && pt < b.endKey) {
        active += 1;
      }
    }
    if (active > maxConcurrent) maxConcurrent = active;
  }

  return Math.max(0, safeTotal - maxConcurrent);
}

export function isRangeAvailableWithTime(
  ranges: BookedDateRange[],
  totalUnits: number,
  startDate: string,
  pickupTime: string,
  endDate: string,
  returnTime: string
): boolean {
  return (
    getMinRemainingWithTime(
      ranges,
      totalUnits,
      startDate,
      pickupTime,
      endDate,
      returnTime
    ) > 0
  );
}

/**
 * For a given `iso` date, returns:
 * - `earliestPickupTime`: if all units are occupied early in the day until a return time (e.g. "22:00"), returns "22:00"; otherwise null.
 * - `latestReturnTime`: if all units are occupied later in the day starting at a pickup time (e.g. "14:00"), returns "14:00"; otherwise null.
 */
export function getDateTimeConstraints(
  ranges: BookedDateRange[],
  totalUnits: number,
  iso: string
): {
  earliestPickupTime: string | null;
  latestReturnTime: string | null;
} {
  const safeTotal = Math.max(1, totalUnits || 1);
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) {
    return { earliestPickupTime: null, latestReturnTime: null };
  }

  const dayStart = `${iso}T00:00`;
  const dayEnd = `${iso}T23:59`;
  const bounds = ranges
    .filter((r) => r.startDate && r.endDate)
    .map(getRangeBounds);

  // Count units occupied at 00:00 on `iso`
  const activeAtMidnight = bounds.filter((b) => b.startKey <= dayStart && dayStart < b.endKey);
  let earliestPickupTime: string | null = null;
  if (activeAtMidnight.length >= safeTotal) {
    // Find earliest return time on `iso` that drops active count below safeTotal
    const returnsToday = activeAtMidnight
      .filter((b) => b.endKey.startsWith(`${iso}T`))
      .map((b) => b.endKey.slice(11))
      .sort();
    const neededFreed = activeAtMidnight.length - safeTotal + 1;
    if (returnsToday.length >= neededFreed) {
      earliestPickupTime = returnsToday[neededFreed - 1];
    }
  }

  // Count units occupied at 23:59 on `iso`
  const activeAtEndOfDay = bounds.filter((b) => b.startKey <= dayEnd && dayEnd < b.endKey);
  let latestReturnTime: string | null = null;
  if (activeAtEndOfDay.length >= safeTotal) {
    const pickupsToday = activeAtEndOfDay
      .filter((b) => b.startKey.startsWith(`${iso}T`))
      .map((b) => b.startKey.slice(11))
      .sort()
      .reverse();
    const neededBefore = activeAtEndOfDay.length - safeTotal + 1;
    if (pickupsToday.length >= neededBefore) {
      latestReturnTime = pickupsToday[neededBefore - 1];
    }
  }

  return { earliestPickupTime, latestReturnTime };
}
