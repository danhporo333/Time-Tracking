import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/features/adjustments", () => ({ getPenaltyBreakdown: vi.fn() }));
vi.mock("@/features/attendance", () => ({ getMonthHours: vi.fn(), getMonthOffDays: vi.fn() }));
vi.mock("@/features/shifts", () => ({ getShifts: vi.fn() }));
vi.mock("../queries", () => ({ findStaffForStats: vi.fn() }));

import { getPenaltyBreakdown } from "@/features/adjustments";
import { getMonthHours, getMonthOffDays } from "@/features/attendance";
import { getShifts } from "@/features/shifts";
import { findStaffForStats } from "../queries";
import { getMonthStats } from "../service";

beforeEach(() => vi.clearAllMocks());

describe("getMonthStats", () => {
  it("lấy cả người đã nghỉ việc có ngày nghỉ hoặc khoản phạt trong tháng", async () => {
    vi.mocked(getMonthOffDays).mockResolvedValue([{ userId: 5, dates: ["2026-11-01"] }]);
    vi.mocked(getPenaltyBreakdown).mockResolvedValue([{ userId: 4, category: "đi trễ", count: 1, amount: 10000 }]);
    vi.mocked(getMonthHours).mockResolvedValue([
      { userId: 6, shiftHours: { 3: 6 }, shiftHolidayHours: { 3: 6 }, probationHours: 0, probationHolidayHours: 0 },
    ]);
    vi.mocked(getShifts).mockResolvedValue([
      { id: 1, name: "Ca sáng", isActive: true, isSystem: true, code: "MORNING", startTime: "07:00", endTime: "15:00", defaultHours: 8, defaultRate: 24000 },
      { id: 3, name: "Ca tối", isActive: false, isSystem: false, code: "EVENING", startTime: "18:00", endTime: "00:00", defaultHours: 6, defaultRate: 30000 },
    ]);
    vi.mocked(findStaffForStats).mockResolvedValue([
      { id: 4, username: "lan", fullName: "Lan", isActive: true },
      { id: 5, username: "minh", fullName: "Minh", isActive: false },
      { id: 6, username: "hai", fullName: "Hai", isActive: false },
    ]);

    const stats = await getMonthStats("2026-11");

    expect(vi.mocked(findStaffForStats).mock.calls[0][0].sort()).toEqual([4, 5, 6]);
    expect(stats.rows[0].shifts).toEqual([{ id: 1, name: "Ca sáng", hours: 0 }]);
    expect(stats.rows[2].shifts).toContainEqual({ id: 3, name: "Ca tối", hours: 6 });
    expect(stats.totals).toEqual({ offDays: 1, penaltyCount: 1, penaltyAmount: 10000 });
    expect(getMonthOffDays).toHaveBeenCalledWith("2026-11");
    expect(getPenaltyBreakdown).toHaveBeenCalledWith("2026-11");
  });
});
