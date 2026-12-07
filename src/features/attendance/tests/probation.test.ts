import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../queries", () => ({
  findShifts: vi.fn(),
  findHolidaysInMonth: vi.fn(),
  sumHoursByUserAndShift: vi.fn(),
  sumHoursByUserAndShiftOnDates: vi.fn(),
  findShiftEntriesOfUsersInMonth: vi.fn(),
}));

import * as queries from "../queries";
import { getMonthHours } from "../service";
import { applyProbationSplit } from "../utils";

const d = (v: number) => ({ toNumber: () => v, valueOf: () => v, toString: () => String(v) });
const day = (s: string) => new Date(`${s}T00:00:00.000Z`);

const empty = {
  shiftHours: {},
  shiftHolidayHours: {},
  probationHours: 0,
  probationHolidayHours: 0,
};

describe("applyProbationSplit", () => {
  // 01/11 sáng 8,5; 02/11 (lễ) chiều 10; 03/11 sáng 8,5
  const entries = [
    { userId: 3, workDate: day("2026-11-01"), hours: 8.5, shiftId: 1 },
    { userId: 3, workDate: day("2026-11-02"), hours: 10, shiftId: 2 },
    { userId: 3, workDate: day("2026-11-03"), hours: 8.5, shiftId: 1 },
  ];
  const hours = { ...empty, userId: 3, shiftHours: { 1: 17, 2: 10 }, shiftHolidayHours: { 2: 10 } };
  const holidays = new Set(["2026-11-02"]);

  it("đang thử việc: chuyển hết sang giờ thử việc, kể cả phần ngày lễ", () => {
    expect(applyProbationSplit(hours, "all", entries, holidays)).toEqual({
      ...empty,
      userId: 3,
      shiftHours: { 1: 0, 2: 0 },
      shiftHolidayHours: { 2: 0 },
      probationHours: 27,
      probationHolidayHours: 10,
    });
  });

  it("lên chính thức ngày 03/11: chỉ ngày 01 và 02 là thử việc", () => {
    expect(applyProbationSplit(hours, "2026-11-03", entries, holidays)).toEqual({
      ...empty,
      userId: 3,
      shiftHours: { 1: 8.5, 2: 0 },
      shiftHolidayHours: { 2: 0 },
      probationHours: 18.5,
      probationHolidayHours: 10,
    });
  });

  it("lên chính thức từ tháng trước: không còn giờ thử việc", () => {
    expect(applyProbationSplit(hours, "2026-10-20", entries, holidays)).toEqual(hours);
  });

  it("bỏ qua dòng của người khác", () => {
    const other = [{ userId: 9, workDate: day("2026-11-01"), hours: 8.5, shiftId: 1 }];
    expect(applyProbationSplit(hours, "all", other, holidays)).toEqual(hours);
  });
});

describe("getMonthHours với mốc thử việc", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(queries.findShifts).mockResolvedValue([
      { id: 1, name: "Sáng", defaultHours: 8.5, isActive: true },
      { id: 2, name: "Chiều", defaultHours: 10, isActive: true },
    ] as never);
    vi.mocked(queries.findHolidaysInMonth).mockResolvedValue([]);
    vi.mocked(queries.sumHoursByUserAndShiftOnDates).mockResolvedValue([] as never);
    vi.mocked(queries.sumHoursByUserAndShift).mockResolvedValue([
      { userId: 3, shiftId: 1, _sum: { hours: d(17) } },
      { userId: 4, shiftId: 1, _sum: { hours: d(8.5) } },
    ] as never);
    vi.mocked(queries.findShiftEntriesOfUsersInMonth).mockResolvedValue([
      { userId: 3, workDate: day("2026-11-01"), hours: d(8.5), shiftId: 1 },
      { userId: 3, workDate: day("2026-11-03"), hours: d(8.5), shiftId: 1 },
    ] as never);
  });

  it("chỉ tách giờ cho người có mốc, người khác giữ nguyên", async () => {
    const r = await getMonthHours("2026-11", undefined, new Map([[3, "2026-11-03"]]));

    expect(queries.findShiftEntriesOfUsersInMonth).toHaveBeenCalledWith([3], "2026-11");
    expect(r.find((h) => h.userId === 3)).toMatchObject({ shiftHours: { 1: 8.5 }, probationHours: 8.5 });
    expect(r.find((h) => h.userId === 4)).toMatchObject({ shiftHours: { 1: 8.5 }, probationHours: 0 });
  });

  it("không truyền mốc thì không đọc thêm và không có giờ thử việc", async () => {
    const r = await getMonthHours("2026-11");
    expect(queries.findShiftEntriesOfUsersInMonth).not.toHaveBeenCalled();
    expect(r.every((h) => h.probationHours === 0)).toBe(true);
  });
});
