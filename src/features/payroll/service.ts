import { getAdjustmentTotals, listAdjustments } from "@/features/adjustments";
import { getMonthHours, getUserMonthDays } from "@/features/attendance";
import { getProbationRate, getRatesForMonth } from "@/features/rates";
import type { ShiftRates } from "@/features/rates";
import { getShifts } from "@/features/shifts";
import type { ShiftItem } from "@/features/shifts";
import { findProbationStaff, findStaffById, findStaffForPayroll } from "./queries";
import type {
  DayDetail,
  MonthlyPayroll,
  PayrollRow,
  PayrollShiftLine,
  PayrollTotals,
  StaffMonthDetail,
} from "./types";
import { calculatePay, calculateShiftPay, isProbationDay, probationCutoffOf } from "./utils";

type Staff = {
  id: number;
  username: string;
  fullName: string;
  isActive: boolean;
  isProbation: boolean;
  officialFrom: Date | null;
};
type Hours = {
  shiftHours: Record<number, number>;
  shiftHolidayHours: Record<number, number>;
  probationHours: number;
  probationHolidayHours: number;
};
type Totals = { bonus: number; penalty: number; meal: number } | undefined;

// Ca hiện trong bảng lương: ca đang dùng, và ca đã ẩn nhưng người này có giờ trong tháng.
function linesFor(shifts: ShiftItem[], hours: Hours | undefined, rates: ShiftRates | undefined): PayrollShiftLine[] {
  return shifts
    .filter((s) => s.isActive || hours?.shiftHours[s.id] !== undefined)
    .map((s) => ({
      shiftId: s.id,
      name: s.name,
      hours: hours?.shiftHours[s.id] ?? 0,
      rate: rates?.[s.id] ?? null,
    }));
}

function buildRow(
  staff: Staff,
  hours: Hours | undefined,
  rates: ShiftRates | undefined,
  probationRate: number | null,
  totals: Totals,
  shifts: ShiftItem[],
): PayrollRow {
  const lines = linesFor(shifts, hours, rates);
  const probationHours = hours?.probationHours ?? 0;
  const bonus = totals?.bonus ?? 0;
  const penalty = totals?.penalty ?? 0;
  const meal = totals?.meal ?? 0;

  // Chỉ coi là thiếu mức khi thật sự có giờ làm của ca đó. Không có giờ thì lương ca là 0đ dù chưa có mức.
  // Giờ chính thức cần mức của ca trong tháng, giờ thử việc cần mức thử việc của tháng.
  const missingRate =
    lines.some((l) => l.hours > 0 && l.rate === null) || (probationHours > 0 && probationRate === null);

  const base = {
    userId: staff.id,
    fullName: staff.fullName,
    username: staff.username,
    isActive: staff.isActive,
    isProbation: staff.isProbation,
    shifts: lines,
    probationHours,
    probationRate,
    bonus,
    penalty,
    meal,
    missingRate,
  };
  if (missingRate) return { ...base, shiftPay: null, netPay: null };

  const { shiftPay, netPay } = calculatePay({
    shifts: lines.map((l) => ({
      hours: l.hours,
      holidayHours: hours?.shiftHolidayHours[l.shiftId] ?? 0,
      rate: l.rate ?? 0,
    })),
    probationHours,
    probationHolidayHours: hours?.probationHolidayHours ?? 0,
    probationRate: probationRate ?? 0,
    bonus,
    penalty,
    meal,
  });
  return { ...base, shiftPay, netPay };
}

function sumTotals(rows: PayrollRow[]): PayrollTotals {
  const totals: PayrollTotals = {
    shiftHours: 0,
    probationHours: 0,
    shiftPay: 0,
    bonus: 0,
    penalty: 0,
    meal: 0,
    netPay: 0,
  };
  for (const r of rows) {
    totals.shiftHours += r.shifts.reduce((sum, l) => sum + l.hours, 0);
    totals.probationHours += r.probationHours;
    totals.bonus += r.bonus;
    totals.penalty += r.penalty;
    totals.meal += r.meal;
    totals.shiftPay += r.shiftPay ?? 0;
    totals.netPay += r.netPay ?? 0;
  }
  return totals;
}
// Mốc thử việc của từng người cho attendance.getMonthHours (người cũ không có mốc thì bỏ qua).
function cutoffMap(staff: { id: number; isProbation: boolean; officialFrom: Date | null }[]) {
  const map = new Map<number, string>();
  for (const s of staff) {
    const cutoff = probationCutoffOf(s);
    if (cutoff !== undefined) map.set(s.id, cutoff);
  }
  return map;
}

export async function getMonthlyPayroll(month: string): Promise<MonthlyPayroll> {
  const probationStaff = await findProbationStaff(month);
  const [hours, rates, probationRate, totals, shifts] = await Promise.all([
    getMonthHours(month, undefined, cutoffMap(probationStaff)),
    getRatesForMonth(month),
    getProbationRate(month),
    getAdjustmentTotals(month),
    getShifts(),
  ]);

  const activeIds = [...hours.map((h) => h.userId), ...totals.map((t) => t.userId)];
  const staff = await findStaffForPayroll(activeIds);

  const hoursById = new Map(hours.map((h) => [h.userId, h]));
  const ratesById = new Map(rates.map((r) => [r.userId, r.rates]));
  const totalsById = new Map(totals.map((t) => [t.userId, t]));

  const rows = staff.map((s) =>
    buildRow(s, hoursById.get(s.id), ratesById.get(s.id), probationRate, totalsById.get(s.id), shifts),
  );
  return {
    month,
    rows,
    totals: sumTotals(rows),
    missingRateCount: rows.filter((r) => r.missingRate).length,
  };
}

// Không kiểm quyền ở đây: trang của chủ quán gọi requireOwner, feature `me` truyền userId lấy từ phiên.
export async function getStaffMonthDetail(userId: number, month: string): Promise<StaffMonthDetail | null> {
  const staff = await findStaffById(userId);
  if (!staff) return null;

  const cutoff = probationCutoffOf(staff);
  const [hours, rates, probationRate, totals, records, adjustments, shifts] = await Promise.all([
    getMonthHours(month, userId, cutoffMap([staff])),
    getRatesForMonth(month, userId),
    getProbationRate(month),
    getAdjustmentTotals(month, userId),
    getUserMonthDays(userId, month),
    listAdjustments(month, userId),
    getShifts(),
  ]);

  const rate = rates[0]?.rates;
  const summary = buildRow(staff, hours[0], rate, probationRate, totals[0], shifts);

  const byDate = new Map<string, DayDetail>();
  for (const rec of records) {
    const probation = isProbationDay(cutoff, rec.date);
    const day =
      byDate.get(rec.date) ?? { date: rec.date, off: false, holiday: rec.holiday, probation, entries: [], pay: 0 };
    if (rec.off) {
      day.off = true;
    } else if (rec.shiftId !== null && rec.shiftName !== null) {
      const officialRate = rate?.[rec.shiftId];
      const shiftRate = probation ? (probationRate ?? undefined) : officialRate;
      const pay = shiftRate === undefined ? null : calculateShiftPay(rec.hours, shiftRate, rec.holiday !== null);
      day.entries.push({ shiftId: rec.shiftId, shiftName: rec.shiftName, hours: rec.hours, pay, note: rec.note });
      day.pay = day.pay === null || pay === null ? null : day.pay + pay;
    }
    byDate.set(rec.date, day);
  }

  return { summary, days: [...byDate.values()], adjustments };
}
