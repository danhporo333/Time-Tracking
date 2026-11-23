import type { MonthHours, ProbationCutoff } from "./types";

type EntryRow = { userId: number; workDate: Date; hours: number; shift: "MORNING" | "AFTERNOON" };

// Ngày "YYYY-MM-DD" của cột DATE (Prisma dùng phần ngày theo UTC).
const dayOf = (d: Date) => d.toISOString().slice(0, 10);

// Chuyển phần giờ thử việc ra khỏi giờ ca. Giờ thử việc là giờ của ngày trước ngày lên chính thức
// ("all" là mọi ngày). Sau khi tách, morning/afternoon...Hours chỉ còn giờ chính thức; probation...Hours gộp hai ca.
export function applyProbationSplit(
  hours: MonthHours,
  cutoff: ProbationCutoff,
  entries: EntryRow[],
  holidayDates: Set<string>,
): MonthHours {
  const result = { ...hours };
  for (const e of entries) {
    if (e.userId !== hours.userId) continue;
    const date = dayOf(e.workDate);
    if (cutoff !== "all" && date >= cutoff) continue;
    const holiday = holidayDates.has(date);
    result.probationHours += e.hours;
    if (e.shift === "MORNING") result.morningHours -= e.hours;
    else result.afternoonHours -= e.hours;
    if (holiday) {
      result.probationHolidayHours += e.hours;
      if (e.shift === "MORNING") result.morningHolidayHours -= e.hours;
      else result.afternoonHolidayHours -= e.hours;
    }
  }
  // Cộng trừ số thập phân có thể để lại sai số rất nhỏ (ví dụ 1e-15).
  for (const key of ["morningHours", "afternoonHours", "morningHolidayHours", "afternoonHolidayHours", "probationHours", "probationHolidayHours"] as const) {
    result[key] = Math.round(result[key] * 100) / 100;
  }
  return result;
}
