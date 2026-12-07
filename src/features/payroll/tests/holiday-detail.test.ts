import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/features/adjustments", () => ({ getAdjustmentTotals: vi.fn(), listAdjustments: vi.fn() }));
vi.mock("@/features/attendance", () => ({ getMonthHours: vi.fn(), getUserMonthDays: vi.fn() }));
vi.mock("@/features/rates", () => ({ getRatesForMonth: vi.fn(), getProbationRate: vi.fn() }));
vi.mock("@/features/shifts", () => ({ getShifts: vi.fn() }));
vi.mock("../queries", () => ({ findStaffForPayroll: vi.fn(), findStaffById: vi.fn(), findProbationStaff: vi.fn() }));

import { getAdjustmentTotals, listAdjustments } from "@/features/adjustments";
import { getMonthHours, getUserMonthDays } from "@/features/attendance";
import { getRatesForMonth } from "@/features/rates";
import { getShifts } from "@/features/shifts";
import { findStaffById } from "../queries";
import { getStaffMonthDetail } from "../service";

const hoang = { id: 3, username: "hoang", fullName: "Hoàng", isActive: true, isProbation: false, officialFrom: null };

const shifts = [
  { id: 1, code: "MORNING", name: "Ca sáng", startTime: "08:00", endTime: "17:00", defaultHours: 8.5, defaultRate: 26000, isSystem: true, isActive: true },
  { id: 2, code: "AFTERNOON", name: "Ca chiều", startTime: "17:00", endTime: "03:00", defaultHours: 10, defaultRate: 28000, isSystem: true, isActive: true },
];

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(getShifts).mockResolvedValue(shifts);
  vi.mocked(getAdjustmentTotals).mockResolvedValue([]);
  vi.mocked(listAdjustments).mockResolvedValue([]);
});

describe("getStaffMonthDetail với ngày lễ", () => {
  it("ngày lễ có tên và lương ca nhân đôi, tổng tháng cộng đúng phần lễ", async () => {
    vi.mocked(findStaffById).mockResolvedValue(hoang);
    // 01/11 thường 8,5 giờ sáng; 02/11 là lễ, 8,5 giờ sáng
    vi.mocked(getMonthHours).mockResolvedValue([
      { userId: 3, shiftHours: { 1: 17 }, shiftHolidayHours: { 1: 8.5 }, probationHours: 0, probationHolidayHours: 0 },
    ]);
    vi.mocked(getRatesForMonth).mockResolvedValue([{ userId: 3, rates: { 1: 26000, 2: 28000 } }]);
    vi.mocked(getUserMonthDays).mockResolvedValue([
      { date: "2026-11-01", off: false, shiftId: 1, shiftName: "Ca sáng", hours: 8.5, note: null, holiday: null },
      { date: "2026-11-02", off: false, shiftId: 1, shiftName: "Ca sáng", hours: 8.5, note: null, holiday: "Giỗ Tổ Hùng Vương" },
    ]);

    const d = await getStaffMonthDetail(3, "2026-11");

    expect(d?.summary).toMatchObject({ shiftPay: 663000, netPay: 663000 });
    expect(d?.days.map((x) => x.pay)).toEqual([221000, 442000]);
    expect(d?.days[0].holiday).toBeNull();
    expect(d?.days[1].holiday).toBe("Giỗ Tổ Hùng Vương");
  });
});
