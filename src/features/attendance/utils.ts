import type { MonthHours, ProbationCutoff } from "./types";

type EntryRow = { userId: number; workDate: Date; hours: number; shiftId: number };

// Ngày "YYYY-MM-DD" của cột DATE (Prisma dùng phần ngày theo UTC).
const dayOf = (d: Date) => d.toISOString().slice(0, 10);

const round2 = (n: number) => Math.round(n * 100) / 100;

// Chuyển phần giờ thử việc ra khỏi giờ ca. Giờ thử việc là giờ của ngày trước ngày lên chính thức
// ("all" là mọi ngày). Sau khi tách, shiftHours chỉ còn giờ chính thức; probation...Hours gộp mọi ca.
export function applyProbationSplit(
  hours: MonthHours,
  cutoff: ProbationCutoff,
  entries: EntryRow[],
  holidayDates: Set<string>,
): MonthHours {
  const result: MonthHours = {
    ...hours,
    shiftHours: { ...hours.shiftHours },
    shiftHolidayHours: { ...hours.shiftHolidayHours },
  };
  for (const e of entries) {
    if (e.userId !== hours.userId) continue;
    const date = dayOf(e.workDate);
    if (cutoff !== "all" && date >= cutoff) continue;
    result.probationHours += e.hours;
    result.shiftHours[e.shiftId] = (result.shiftHours[e.shiftId] ?? 0) - e.hours;
    if (holidayDates.has(date)) {
      result.probationHolidayHours += e.hours;
      result.shiftHolidayHours[e.shiftId] = (result.shiftHolidayHours[e.shiftId] ?? 0) - e.hours;
    }
  }
  // Cộng trừ số thập phân có thể để lại sai số rất nhỏ (ví dụ 1e-15).
  result.probationHours = round2(result.probationHours);
  result.probationHolidayHours = round2(result.probationHolidayHours);
  for (const key of Object.keys(result.shiftHours)) result.shiftHours[Number(key)] = round2(result.shiftHours[Number(key)] ?? 0);
  for (const key of Object.keys(result.shiftHolidayHours)) {
    result.shiftHolidayHours[Number(key)] = round2(result.shiftHolidayHours[Number(key)] ?? 0);
  }
  return result;
}