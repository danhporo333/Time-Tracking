import { fail, ok, type ActionResult } from "@/lib/result";
import {
  findActiveStaff,
  findEntriesByDate,
  findHolidayByDate,
  findHolidaysInMonth,
  findOffEntriesInMonth,
  findShiftEntriesOfUsersInMonth,
  findShifts,
  findStaffByIds,
  findUserEntriesInMonth,
  replaceDayEntries,
  replaceHolidayDay,
  sumHoursByUserAndShift,
  sumHoursByUserAndShiftOnDates,
  type HolidayInput,
  type NewEntry,
} from "./queries";
import type {
  DayEntryInput,
  DayEntryRow,
  DayRecord,
  DayView,
  MonthHours,
  OffDays,
  ProbationCutoff,
  ShiftEntry,
} from "./types";
import { applyProbationSplit } from "./utils";

export async function getDayEntries(date: string): Promise<DayView> {
  const [staff, entries, shifts, holiday] = await Promise.all([
    findActiveStaff(),
    findEntriesByDate(date),
    findShifts(),
    findHolidayByDate(date),
  ]);
  // Ca đã ẩn chỉ hiện khi ngày này đã có người chấm, để không mất dữ liệu khi lưu lại.
  const usedShiftIds = new Set(entries.flatMap((e) => (e.shiftId === null ? [] : [e.shiftId])));

  const rows: DayEntryRow[] = staff.map((s) => {
    const mine = entries.filter((e) => e.userId === s.id);
    const byShift: Record<number, ShiftEntry> = {};
    for (const e of mine) {
      if (!e.isOff && e.shiftId !== null) byShift[e.shiftId] = { hours: Number(e.hours), note: e.note };
    }
    return {
      userId: s.id,
      fullName: s.fullName,
      username: s.username,
      off: mine.some((e) => e.isOff),
      shifts: byShift,
    };
  });

  return {
    date,
    shifts: shifts
      .filter((s) => s.isActive || usedShiftIds.has(s.id))
      .map((s) => ({ ...s, defaultHours: Number(s.defaultHours) })),
    holiday: holiday?.note ?? null,
    rows,
  };
}
// holiday: { note } nếu ngày này là ngày lễ (lương ca nhân đôi), null nếu không, undefined thì giữ nguyên ngày lễ cũ.
export async function saveDayEntriesFor(
  date: string,
  entries: DayEntryInput[],
  holiday?: HolidayInput,
): Promise<ActionResult<{ saved: number }>> {
  const ids = entries.map((e) => e.userId);
  if (new Set(ids).size !== ids.length) {
    return fail("COMMON_001", "Một nhân viên xuất hiện nhiều lần");
  }
  if (entries.some((e) => e.off && e.shifts.length > 0)) {
    return fail("ATT_002", "Ngày đã Off nhưng có ca, hoặc có ca nhưng đánh dấu Off");
  }

  const [users, shifts] = await Promise.all([findStaffByIds(ids), findShifts()]);
  const byId = new Map(users.map((u) => [u.id, u]));
  for (const id of ids) {
    const user = byId.get(id);
    if (!user || user.role !== "STAFF") return fail("STAFF_002", "Không tìm thấy nhân viên");
    if (!user.isActive) return fail("ATT_003", "Nhân viên đã nghỉ việc, không chấm công được");
  }

  const shiftIds = new Set(shifts.map((s) => s.id));
  const picked = entries.flatMap((e) => e.shifts.map((s) => s.shiftId));
  if (picked.some((id) => !shiftIds.has(id))) return fail("SHIFT_004", "Không tìm thấy ca");
  if (entries.some((e) => new Set(e.shifts.map((s) => s.shiftId)).size !== e.shifts.length)) {
    return fail("COMMON_001", "Một ca được chọn nhiều lần");
  }
  const hiddenIds = new Set(shifts.filter((s) => !s.isActive).map((s) => s.id));
  if (picked.some((id) => hiddenIds.has(id))) {
    const existing = new Set(
      (await findEntriesByDate(date)).filter((e) => !e.isOff).map((e) => `${e.userId}:${e.shiftId}`),
    );
    if (entries.some((e) => e.shifts.some((s) => hiddenIds.has(s.shiftId) && !existing.has(`${e.userId}:${s.shiftId}`)))) {
      return fail("SHIFT_005", "Ca đã ẩn, chỉ có thể sửa lượt chấm công cũ");
    }
  }

  const rows = entries.flatMap((e): NewEntry[] => {
    if (e.off) return [{ userId: e.userId, shiftId: null, hours: 0, isOff: true, note: null }];
    return e.shifts.map((s) => ({
      userId: e.userId,
      shiftId: s.shiftId,
      hours: s.hours,
      isOff: false,
      note: s.note ?? null,
    }));
  });
  await replaceDayEntries(date, ids, rows);
  if (holiday !== undefined) await replaceHolidayDay(date, holiday);
  return ok({ saved: entries.length });
}

// Tổng giờ theo ca của từng nhân viên trong tháng. Ca qua nửa đêm tính theo ngày bắt đầu ca.
// Giờ rơi vào ngày lễ được tách riêng (shiftHolidayHours) để payroll tính thêm một lần, thành ×2.
// probationCutoffs: mốc thử việc của từng người (xem ProbationCutoff). Không truyền thì không tách giờ thử việc.
export async function getMonthHours(
  month: string,
  userId?: number,
  probationCutoffs?: Map<number, ProbationCutoff>,
): Promise<MonthHours[]> {
  const [sums, holidays] = await Promise.all([sumHoursByUserAndShift(month, userId), findHolidaysInMonth(month)]);
  const holidaySums = await sumHoursByUserAndShiftOnDates(
    holidays.map((h) => h.workDate),
    userId,
  );
  const byUser = new Map<number, MonthHours>();
  const entryFor = (id: number): MonthHours => {
    const existing = byUser.get(id);
    if (existing) return existing;
    const created: MonthHours = {
      userId: id,
      shiftHours: {},
      shiftHolidayHours: {},
      probationHours: 0,
      probationHolidayHours: 0,
    };
    byUser.set(id, created);
    return created;
  };

  for (const sum of sums) {
    if (sum.shiftId === null) continue;
    const entry = entryFor(sum.userId);
    entry.shiftHours[sum.shiftId] = (entry.shiftHours[sum.shiftId] ?? 0) + Number(sum._sum.hours ?? 0);
  }
  for (const sum of holidaySums) {
    if (sum.shiftId === null) continue;
    const entry = entryFor(sum.userId);
    entry.shiftHolidayHours[sum.shiftId] = (entry.shiftHolidayHours[sum.shiftId] ?? 0) + Number(sum._sum.hours ?? 0);
  }

  const result = [...byUser.values()];
  if (!probationCutoffs || probationCutoffs.size === 0) return result;

  const probationIds = result.map((h) => h.userId).filter((id) => probationCutoffs.has(id));
  const rows = await findShiftEntriesOfUsersInMonth(probationIds, month);
  const entries = rows.flatMap((r) =>
    r.shiftId === null ? [] : [{ userId: r.userId, workDate: r.workDate, hours: Number(r.hours), shiftId: r.shiftId }],
  );
  const holidayDates = new Set(holidays.map((h) => h.workDate.toISOString().slice(0, 10)));
  return result.map((h) => {
    const cutoff = probationCutoffs.get(h.userId);
    return cutoff === undefined ? h : applyProbationSplit(h, cutoff, entries, holidayDates);
  });
}
export async function getUserMonthDays(userId: number, month: string): Promise<DayRecord[]> {
  const [rows, holidays] = await Promise.all([
    findUserEntriesInMonth(userId, month),
    findHolidaysInMonth(month),
  ]);
  const holidayNote = new Map(holidays.map((h) => [h.workDate.toISOString().slice(0, 10), h.note]));
  return rows.map((r) => {
    const date = r.workDate.toISOString().slice(0, 10);
    return {
      date,
      off: r.isOff,
      shiftId: r.shift?.id ?? null,
      shiftName: r.shift?.name ?? null,
      hours: Number(r.hours),
      note: r.note,
      holiday: holidayNote.get(date) ?? null,
    };
  });
}

// Các ngày Off của từng nhân viên trong tháng (chỉ người có ngày Off). Mỗi ngày tối đa một dòng Off.
export async function getMonthOffDays(month: string): Promise<OffDays[]> {
  const rows = await findOffEntriesInMonth(month);
  const byUser = new Map<number, string[]>();
  for (const r of rows) {
    const date = r.workDate.toISOString().slice(0, 10);
    const dates = byUser.get(r.userId) ?? [];
    if (!dates.includes(date)) dates.push(date);
    byUser.set(r.userId, dates);
  }
  return [...byUser.entries()].map(([userId, dates]) => ({ userId, dates }));
}
