import { Prisma } from "@prisma/client";
import { fail, ok, type ActionResult } from "@/lib/result";
import { currentMonth, previousMonth } from "@/shared/utils/month";
import {
  findActiveShifts,
  findActiveStaff,
  findMonthSetting,
  findRatesByMonth,
  insertMonthSetting,
  insertRates,
  updateMonthSetting,
  updateRates,
} from "./queries";
import type { MonthlyRates, ShiftRates } from "./types";
import { resolveInitialRate, resolveProbationRate } from "./utils";

type RateRecord = { userId: number; shiftId: number; rate: number };

function groupByUser(rows: RateRecord[]): Map<number, ShiftRates> {
  const map = new Map<number, ShiftRates>();
  for (const r of rows) map.set(r.userId, { ...(map.get(r.userId) ?? {}), [r.shiftId]: r.rate });
  return map;
}

// Các ca đang dùng và mức lương tháng của từng nhân viên đang làm.
export async function getMonthlyRates(month: string): Promise<MonthlyRates> {
  const [staff, rates, shifts] = await Promise.all([findActiveStaff(), findRatesByMonth(month), findActiveShifts()]);
  const byUser = groupByUser(rates);
  return {
    shifts: shifts.map((s) => ({ id: s.id, name: s.name })),
    rows: staff.map((s) => ({
      userId: s.id,
      fullName: s.fullName,
      username: s.username,
      isProbation: s.isProbation,
      rates: byUser.get(s.id) ?? {},
    })),
  };
}

// Tạo mức thử việc của tháng nếu chưa có: chép tháng trước, không có thì mặc định. Không ghi đè.
async function ensureMonthSetting(month: string): Promise<void> {
  const [current, previous] = await Promise.all([
    findMonthSetting(month),
    findMonthSetting(previousMonth(month)),
  ]);
  if (current) return;
  await insertMonthSetting(month, resolveProbationRate(previous?.probationRate ?? null));
}

// Tạo mức lương còn thiếu của tháng (kể cả mức thử việc), theo từng nhân viên và từng ca đang dùng.
// Không ghi đè mức đã có, chạy lại cho cùng kết quả. created là số mức (nhân viên × ca) vừa tạo.
export async function ensureMonthRatesFor(month: string): Promise<ActionResult<{ created: number }>> {
  const [staff, existing, previous, shifts] = await Promise.all([
    findActiveStaff(),
    findRatesByMonth(month),
    findRatesByMonth(previousMonth(month)),
    findActiveShifts(),
    ensureMonthSetting(month),
  ]);
  if (shifts.length === 0) {
    return fail("COMMON_003", "Chưa có ca nào đang dùng, hãy thêm ca hoặc chạy seed");
  }

  const existingByUser = groupByUser(existing);
  const previousByUser = groupByUser(previous);

  const rows = staff.flatMap((s) => {
    const have = existingByUser.get(s.id) ?? {};
    const last = previousByUser.get(s.id);
    return shifts
      .filter((shift) => have[shift.id] === undefined)
      .map((shift) => ({
        userId: s.id,
        month,
        shiftId: shift.id,
        rate: resolveInitialRate({
          previous: last?.[shift.id],
          hadPreviousMonth: last !== undefined,
          userDefaultRate: shift.isSystem ? s.defaultRate : null,
          shiftDefaultRate: shift.defaultRate,
        }),
      }));
  });

  if (rows.length === 0) return ok({ created: 0 });
  const result = await insertRates(rows);
  return ok({ created: result.count });
}

export async function saveRatesFor(
  month: string,
  entries: { userId: number; rates: { shiftId: number; rate: number }[] }[],
): Promise<ActionResult<{ saved: number }>> {
  const existing = await findRatesByMonth(month);
  const have = new Set(existing.map((r) => `${r.userId}:${r.shiftId}`));
  const rows = entries.flatMap((e) => e.rates.map((r) => ({ userId: e.userId, shiftId: r.shiftId, rate: r.rate })));
  if (rows.some((r) => !have.has(`${r.userId}:${r.shiftId}`))) {
    return fail("RATE_002", "Chưa có mức lương của tháng này, cần tạo mức lương trước");
  }
  try {
    await updateRates(month, rows);
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2025") {
      return fail("RATE_002", "Chưa có mức lương của tháng này, cần tạo mức lương trước");
    }
    throw e;
  }
  return ok({ saved: entries.length });
}

// Mức thử việc của tháng (đ/giờ, cả hai ca), null nếu tháng chưa tạo mức.
export async function getProbationRate(month: string): Promise<number | null> {
  const setting = await findMonthSetting(month);
  return setting?.probationRate ?? null;
}

export async function saveProbationRateFor(
  month: string,
  probationRate: number,
): Promise<ActionResult<{ probationRate: number }>> {
  if (!(await findMonthSetting(month))) {
    return fail("RATE_002", "Chưa có mức lương của tháng này, cần tạo mức lương trước");
  }
  await updateMonthSetting(month, probationRate);
  return ok({ probationRate });
}

// Mức lương của mọi nhân viên có mức trong tháng, kể cả người đã nghỉ việc và ca đã ẩn. Dùng cho bảng lương.
export async function getRatesForMonth(
  month: string,
  userId?: number,
): Promise<{ userId: number; rates: ShiftRates }[]> {
  const rows = await findRatesByMonth(month);
  return [...groupByUser(rows.filter((r) => userId === undefined || r.userId === userId))].map(([id, rates]) => ({
    userId: id,
    rates,
  }));
}

// Tự tạo mức lương còn thiếu, chỉ cho tháng hiện tại (giờ Việt Nam). Các tháng khác (đã qua hoặc chưa tới)
// vẫn để chủ quán tự bấm tạo, tránh sinh mức lương lịch sử âm thầm. Lỗi cấu hình ca không làm hỏng trang.
export async function autoEnsureMonthRates(month: string, now: Date = new Date()): Promise<{ created: number }> {
  if (month !== currentMonth(now)) return { created: 0 };
  const result = await ensureMonthRatesFor(month);
  return { created: result.success ? result.data.created : 0 };
}
