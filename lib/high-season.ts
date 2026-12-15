export const HIGH_SEASON_SURCHARGE_PER_DAY = 100000;

/**
 * Banner High Season Natal & Tahun Baru aktif selama bulan Desember hingga 5 Januari.
 * Mulai tanggal 6 Januari (dan bulan lainnya), banner otomatis nonaktif.
 */
export function isHighSeasonBannerPeriod(date: Date = new Date()): boolean {
  const month = date.getMonth() + 1; // 1-12
  const day = date.getDate(); // 1-31
  return month === 12 || (month === 1 && day <= 5);
}

export function getVehicleRentalDays(
  startDateStr: string,
  endDateStr: string,
  driverOption: "self" | "driver"
): number {
  if (!startDateStr || !endDateStr) return 1;
  const start = new Date(startDateStr);
  const end = new Date(endDateStr);
  if (end < start) return 1;
  const diffTime = Math.abs(end.getTime() - start.getTime());
  const diffDays = Math.round(diffTime / (1000 * 60 * 60 * 24));
  if (driverOption === "driver") {
    return diffDays + 1;
  }
  return diffDays === 0 ? 1 : diffDays;
}

export function getVehicleHighSeasonDays(
  startDateStr: string,
  endDateStr: string,
  rentalDays: number
): number {
  if (!startDateStr || !endDateStr || rentalDays <= 0) return 0;
  const [sYear, sMonth, sDay] = startDateStr.split("-").map(Number);
  const [eYear, eMonth, eDay] = endDateStr.split("-").map(Number);
  if (!sYear || !sMonth || !sDay || !eYear || !eMonth || !eDay) return 0;

  const start = new Date(sYear, sMonth - 1, sDay);
  const end = new Date(eYear, eMonth - 1, eDay);
  if (end < start) return 0;

  let count = 0;
  for (let i = 0; i < rentalDays; i++) {
    const current = new Date(sYear, sMonth - 1, sDay + i);
    const month = current.getMonth() + 1;
    const day = current.getDate();
    if ((month === 12 && day >= 20) || (month === 1 && day <= 5)) {
      count++;
    }
  }
  return count;
}
