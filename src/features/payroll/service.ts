import { getAdjustmentTotals, listAdjustments } from "@/features/adjustments";
import { getMonthHours, getUserMonthDays } from "@/features/attendance";
import { getProbationRate, getRatesForMonth } from "@/features/rates";
import { findProbationStaff, findStaffById, findStaffForPayroll } from "./queries";
import type {
  DayDetail,
  MonthlyPayroll,
  PayrollRow,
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
  morningHours: number;
  afternoonHours: number;
  morningHolidayHours: number;
  afternoonHolidayHours: number;
  probationHours: number;
  probationHolidayHours: number;
};
type Rates = { morningRate: number; afternoonRate: number } | undefined;
type Totals = { bonus: number; penalty: number; meal: number } | undefined;

function buildRow(
  staff: Staff,
  hours: Hours | undefined,
  rates: Rates,
  probationRate: number | null,
  totals: Totals,
): PayrollRow {
  const morningHours = hours?.morningHours ?? 0;
  const afternoonHours = hours?.afternoonHours ?? 0;
  const probationHours = hours?.probationHours ?? 0;
  const bonus = totals?.bonus ?? 0;
  const penalty = totals?.penalty ?? 0;
  const meal = totals?.meal ?? 0;

  // Chỉ coi là thiếu mức khi thật sự có giờ làm. Không có giờ thì lương ca là 0đ dù chưa có mức.
  // Giờ chính thức cần dòng monthly_rates, giờ thử việc cần mức thử việc của tháng.
  const missingRate =
    ((morningHours > 0 || afternoonHours > 0) && !rates) || (probationHours > 0 && probationRate === null);

  const base = {
    userId: staff.id,
    fullName: staff.fullName,
    username: staff.username,
    isActive: staff.isActive,
    isProbation: staff.isProbation,
    morningHours,
    afternoonHours,
    morningRate: rates?.morningRate ?? null,
    afternoonRate: rates?.afternoonRate ?? null,
    probationHours,
    probationRate,
    bonus,
    penalty,
    meal,
    missingRate,
  };
  if (missingRate) return { ...base, shiftPay: null, netPay: null };

  const { shiftPay, netPay } = calculatePay({
    morningHours,
    afternoonHours,
    morningHolidayHours: hours?.morningHolidayHours ?? 0,
    afternoonHolidayHours: hours?.afternoonHolidayHours ?? 0,
    morningRate: rates?.morningRate ?? 0,
    afternoonRate: rates?.afternoonRate ?? 0,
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
    morningHours: 0,
    afternoonHours: 0,
    probationHours: 0,
    shiftPay: 0,
    bonus: 0,
    penalty: 0,
    meal: 0,
    netPay: 0,
  };
  for (const r of rows) {
    totals.morningHours += r.morningHours;
    totals.afternoonHours += r.afternoonHours;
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
  const [hours, rates, probationRate, totals] = await Promise.all([
    getMonthHours(month, undefined, cutoffMap(probationStaff)),
    getRatesForMonth(month),
    getProbationRate(month),
    getAdjustmentTotals(month),
  ]);

  const activeIds = [...hours.map((h) => h.userId), ...totals.map((t) => t.userId)];
  const staff = await findStaffForPayroll(activeIds);

  const hoursById = new Map(hours.map((h) => [h.userId, h]));
  const ratesById = new Map(rates.map((r) => [r.userId, r]));
  const totalsById = new Map(totals.map((t) => [t.userId, t]));

  const rows = staff.map((s) =>
    buildRow(s, hoursById.get(s.id), ratesById.get(s.id), probationRate, totalsById.get(s.id)),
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
  const [hours, rates, probationRate, totals, records, adjustments] = await Promise.all([
    getMonthHours(month, userId, cutoffMap([staff])),
    getRatesForMonth(month, userId),
    getProbationRate(month),
    getAdjustmentTotals(month, userId),
    getUserMonthDays(userId, month),
    listAdjustments(month, userId),
  ]);

  const rate = rates[0];
  const summary = buildRow(staff, hours[0], rate, probationRate, totals[0]);

  const byDate = new Map<string, DayDetail>();
  for (const rec of records) {
    const probation = isProbationDay(cutoff, rec.date);
    const day =
      byDate.get(rec.date) ?? { date: rec.date, off: false, holiday: rec.holiday, probation, entries: [], pay: 0 };
    if (rec.off) {
      day.off = true;
    } else if (rec.shift) {
      const officialRate = rec.shift === "MORNING" ? rate?.morningRate : rate?.afternoonRate;
      const shiftRate = probation ? (probationRate ?? undefined) : officialRate;
      const pay = shiftRate === undefined ? null : calculateShiftPay(rec.hours, shiftRate, rec.holiday !== null);
      day.entries.push({ shift: rec.shift, hours: rec.hours, pay, note: rec.note });
      day.pay = day.pay === null || pay === null ? null : day.pay + pay;
    }
    byDate.set(rec.date, day);
  }

  return { summary, days: [...byDate.values()], adjustments };
}
