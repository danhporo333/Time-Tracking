import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/features/adjustments", () => ({ getAdjustmentTotals: vi.fn(), listAdjustments: vi.fn() }));
vi.mock("@/features/attendance", () => ({ getMonthHours: vi.fn(), getUserMonthDays: vi.fn() }));
vi.mock("@/features/rates", () => ({ getRatesForMonth: vi.fn(), getProbationRate: vi.fn() }));
vi.mock("../queries", () => ({ findStaffForPayroll: vi.fn(), findStaffById: vi.fn(), findProbationStaff: vi.fn() }));

import { getAdjustmentTotals, listAdjustments } from "@/features/adjustments";
import { getMonthHours, getUserMonthDays } from "@/features/attendance";
import { getProbationRate, getRatesForMonth } from "@/features/rates";
import { findProbationStaff, findStaffById, findStaffForPayroll } from "../queries";
import { getMonthlyPayroll, getStaffMonthDetail } from "../service";

const hoang = { id: 3, username: "hoang", fullName: "Hoàng", isActive: true, isProbation: false, officialFrom: null };
const lan = { id: 4, username: "lan", fullName: "Lan", isActive: true, isProbation: false, officialFrom: null };
const minh = { id: 5, username: "minh", fullName: "Minh", isActive: false, isProbation: false, officialFrom: null };

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(getMonthHours).mockResolvedValue([]);
  vi.mocked(getRatesForMonth).mockResolvedValue([]);
  vi.mocked(getAdjustmentTotals).mockResolvedValue([]);
  vi.mocked(getUserMonthDays).mockResolvedValue([]);
  vi.mocked(listAdjustments).mockResolvedValue([]);
  vi.mocked(findProbationStaff).mockResolvedValue([]);
  vi.mocked(getProbationRate).mockResolvedValue(22000);
});

describe("getMonthlyPayroll", () => {
  it("tính lương theo giờ, mức, thưởng và phạt của từng người", async () => {
    vi.mocked(getMonthHours).mockResolvedValue([{ userId: 3, morningHours: 14, afternoonHours: 10, morningHolidayHours: 0, afternoonHolidayHours: 0, probationHours: 0, probationHolidayHours: 0 }]);
    vi.mocked(getRatesForMonth).mockResolvedValue([{ userId: 3, morningRate: 26000, afternoonRate: 28000 }]);
    vi.mocked(getAdjustmentTotals).mockResolvedValue([{ userId: 3, bonus: 50000, penalty: 20000, meal: 30000 }]);
    vi.mocked(findStaffForPayroll).mockResolvedValue([hoang]);

    const p = await getMonthlyPayroll("2026-11");

    expect(p.rows[0]).toMatchObject({ userId: 3, shiftPay: 644000, bonus: 50000, penalty: 20000, meal: 30000, netPay: 644000, missingRate: false });
    expect(p.totals).toMatchObject({ morningHours: 14, afternoonHours: 10, shiftPay: 644000, meal: 30000, netPay: 644000 });
  });

  it("nhân viên không có giờ làm cho 0đ dù chưa có mức lương", async () => {
    vi.mocked(findStaffForPayroll).mockResolvedValue([lan]);
    const p = await getMonthlyPayroll("2026-11");
    expect(p.rows[0]).toMatchObject({ shiftPay: 0, netPay: 0, missingRate: false });
    expect(p.missingRateCount).toBe(0);
  });

  it("có giờ làm nhưng chưa có mức lương: đánh dấu thiếu, không tính tiền, không cộng vào tổng", async () => {
    vi.mocked(getMonthHours).mockResolvedValue([
      { userId: 3, morningHours: 8.5, afternoonHours: 0, morningHolidayHours: 0, afternoonHolidayHours: 0, probationHours: 0, probationHolidayHours: 0 },
      { userId: 4, morningHours: 8.5, afternoonHours: 0, morningHolidayHours: 0, afternoonHolidayHours: 0, probationHours: 0, probationHolidayHours: 0 },
    ]);
    vi.mocked(getRatesForMonth).mockResolvedValue([{ userId: 3, morningRate: 26000, afternoonRate: 28000 }]);
    vi.mocked(findStaffForPayroll).mockResolvedValue([hoang, lan]);

    const p = await getMonthlyPayroll("2026-11");

    expect(p.rows[1]).toMatchObject({ userId: 4, missingRate: true, shiftPay: null, netPay: null });
    expect(p.missingRateCount).toBe(1);
    expect(p.totals.netPay).toBe(221000);
  });

  it("chỉ thưởng phạt, không có giờ làm: thực lãnh là thưởng trừ phạt và ăn uống", async () => {
    vi.mocked(getAdjustmentTotals).mockResolvedValue([{ userId: 4, bonus: 30000, penalty: 10000, meal: 5000 }]);
    vi.mocked(findStaffForPayroll).mockResolvedValue([lan]);
    const p = await getMonthlyPayroll("2026-11");
    expect(p.rows[0]).toMatchObject({ shiftPay: 0, netPay: 15000 });
  });

  it("yêu cầu cả người đã nghỉ việc có dữ liệu trong tháng", async () => {
    vi.mocked(getMonthHours).mockResolvedValue([{ userId: 5, morningHours: 8, afternoonHours: 0, morningHolidayHours: 0, afternoonHolidayHours: 0, probationHours: 0, probationHolidayHours: 0 }]);
    vi.mocked(getAdjustmentTotals).mockResolvedValue([{ userId: 4, bonus: 1000, penalty: 0, meal: 0 }]);
    vi.mocked(getRatesForMonth).mockResolvedValue([{ userId: 5, morningRate: 24000, afternoonRate: 26000 }]);
    vi.mocked(findStaffForPayroll).mockResolvedValue([lan, minh]);

    const p = await getMonthlyPayroll("2026-11");

    expect(vi.mocked(findStaffForPayroll).mock.calls[0][0].sort()).toEqual([4, 5]);
    expect(p.rows.find((r) => r.userId === 5)).toMatchObject({ isActive: false, shiftPay: 192000 });
  });

  it("không có nhân viên nào thì bảng rỗng, tổng 0", async () => {
    vi.mocked(findStaffForPayroll).mockResolvedValue([]);
    const p = await getMonthlyPayroll("2026-11");
    expect(p.rows).toEqual([]);
    expect(p.totals.netPay).toBe(0);
  });
});

describe("getStaffMonthDetail", () => {
  it("không phải nhân viên thì trả null và không đọc dữ liệu", async () => {
    vi.mocked(findStaffById).mockResolvedValue(null);
    expect(await getStaffMonthDetail(1, "2026-11")).toBeNull();
    expect(getMonthHours).not.toHaveBeenCalled();
  });

  it("gom từng ngày: hai ca trong một ngày, ngày Off, tiền từng ngày", async () => {
    vi.mocked(findStaffById).mockResolvedValue(hoang);
    vi.mocked(getMonthHours).mockResolvedValue([{ userId: 3, morningHours: 22.5, afternoonHours: 10, morningHolidayHours: 0, afternoonHolidayHours: 0, probationHours: 0, probationHolidayHours: 0 }]);
    vi.mocked(getRatesForMonth).mockResolvedValue([{ userId: 3, morningRate: 26000, afternoonRate: 28000 }]);
    vi.mocked(getUserMonthDays).mockResolvedValue([
      { date: "2026-11-01", off: false, shift: "MORNING", hours: 8.5, note: null , holiday: null },
      { date: "2026-11-02", off: false, shift: "MORNING", hours: 5.5, note: "về sớm lúc 13h" , holiday: null },
      { date: "2026-11-03", off: false, shift: "MORNING", hours: 8.5, note: null , holiday: null },
      { date: "2026-11-03", off: false, shift: "AFTERNOON", hours: 10, note: null , holiday: null },
      { date: "2026-11-04", off: true, shift: null, hours: 0, note: null , holiday: null },
    ]);

    const d = await getStaffMonthDetail(3, "2026-11");

    expect(d?.summary).toMatchObject({ shiftPay: 865000, netPay: 865000 });
    expect(d?.days.map((x) => x.pay)).toEqual([221000, 143000, 501000, 0]);
    expect(d?.days[2].entries).toHaveLength(2);
    expect(d?.days[3]).toMatchObject({ off: true, entries: [] });
    expect(d?.days[1].entries[0].note).toBe("về sớm lúc 13h");
  });

  it("thiếu mức lương thì tiền từng ngày là null", async () => {
    vi.mocked(findStaffById).mockResolvedValue(lan);
    vi.mocked(getMonthHours).mockResolvedValue([{ userId: 4, morningHours: 8.5, afternoonHours: 0, morningHolidayHours: 0, afternoonHolidayHours: 0, probationHours: 0, probationHolidayHours: 0 }]);
    vi.mocked(getUserMonthDays).mockResolvedValue([{ date: "2026-11-01", off: false, shift: "MORNING", hours: 8.5, note: null , holiday: null }]);

    const d = await getStaffMonthDetail(4, "2026-11");

    expect(d?.summary.missingRate).toBe(true);
    expect(d?.days[0].pay).toBeNull();
  });

  it("chỉ đọc dữ liệu của đúng nhân viên được hỏi", async () => {
    vi.mocked(findStaffById).mockResolvedValue(hoang);
    await getStaffMonthDetail(3, "2026-11");
    expect(getMonthHours).toHaveBeenCalledWith("2026-11", 3, new Map());
    expect(getRatesForMonth).toHaveBeenCalledWith("2026-11", 3);
    expect(getAdjustmentTotals).toHaveBeenCalledWith("2026-11", 3);
    expect(getUserMonthDays).toHaveBeenCalledWith(3, "2026-11");
    expect(listAdjustments).toHaveBeenCalledWith("2026-11", 3);
  });
});

describe("nhân viên thử việc", () => {
  const tuan = { id: 6, username: "tuan", fullName: "Tuấn", isActive: true, isProbation: true, officialFrom: null };
  const vy = {
    id: 7,
    username: "vy",
    fullName: "Vy",
    isActive: true,
    isProbation: false,
    officialFrom: new Date("2026-11-03T00:00:00.000Z"),
  };
  const noHours = { morningHours: 0, afternoonHours: 0, morningHolidayHours: 0, afternoonHolidayHours: 0 };

  it("truyền mốc thử việc cho attendance: đang thử việc là all, đã lên chính thức là ngày lên", async () => {
    vi.mocked(findProbationStaff).mockResolvedValue([tuan, vy]);
    vi.mocked(findStaffForPayroll).mockResolvedValue([]);

    await getMonthlyPayroll("2026-11");

    expect(findProbationStaff).toHaveBeenCalledWith("2026-11");
    expect(getMonthHours).toHaveBeenCalledWith("2026-11", undefined, new Map([[6, "all"], [7, "2026-11-03"]]));
  });

  it("giờ thử việc tính theo mức thử việc của tháng, cộng thưởng phạt như thường", async () => {
    vi.mocked(findProbationStaff).mockResolvedValue([tuan]);
    vi.mocked(findStaffForPayroll).mockResolvedValue([tuan]);
    vi.mocked(getMonthHours).mockResolvedValue([{ userId: 6, ...noHours, probationHours: 18.5, probationHolidayHours: 0 }]);
    vi.mocked(getRatesForMonth).mockResolvedValue([{ userId: 6, morningRate: 26000, afternoonRate: 28000 }]);
    vi.mocked(getAdjustmentTotals).mockResolvedValue([{ userId: 6, bonus: 10000, penalty: 0, meal: 5000 }]);

    const p = await getMonthlyPayroll("2026-11");

    // 18,5 × 22.000 = 407.000
    expect(p.rows[0]).toMatchObject({ isProbation: true, probationHours: 18.5, probationRate: 22000, shiftPay: 407000, netPay: 412000 });
    expect(p.totals.probationHours).toBe(18.5);
  });

  it("lên chính thức giữa tháng: phần thử việc 22.000, phần chính thức theo mức tháng", async () => {
    vi.mocked(findProbationStaff).mockResolvedValue([vy]);
    vi.mocked(findStaffForPayroll).mockResolvedValue([vy]);
    vi.mocked(getMonthHours).mockResolvedValue([
      { userId: 7, morningHours: 8.5, afternoonHours: 10, morningHolidayHours: 0, afternoonHolidayHours: 0, probationHours: 17, probationHolidayHours: 0 },
    ]);
    vi.mocked(getRatesForMonth).mockResolvedValue([{ userId: 7, morningRate: 26000, afternoonRate: 28000 }]);

    const p = await getMonthlyPayroll("2026-11");

    // 17 × 22.000 + 8,5 × 26.000 + 10 × 28.000 = 374.000 + 221.000 + 280.000
    expect(p.rows[0]).toMatchObject({ isProbation: false, shiftPay: 875000 });
  });

  it("có giờ thử việc nhưng tháng chưa có mức thử việc: thiếu mức, không tính tiền", async () => {
    vi.mocked(findProbationStaff).mockResolvedValue([tuan]);
    vi.mocked(findStaffForPayroll).mockResolvedValue([tuan]);
    vi.mocked(getProbationRate).mockResolvedValue(null);
    vi.mocked(getMonthHours).mockResolvedValue([{ userId: 6, ...noHours, probationHours: 8.5, probationHolidayHours: 0 }]);
    vi.mocked(getRatesForMonth).mockResolvedValue([{ userId: 6, morningRate: 26000, afternoonRate: 28000 }]);

    const p = await getMonthlyPayroll("2026-11");

    expect(p.rows[0]).toMatchObject({ missingRate: true, shiftPay: null, probationRate: null });
  });

  it("chỉ có giờ thử việc thì không cần dòng mức chính thức", async () => {
    vi.mocked(findProbationStaff).mockResolvedValue([tuan]);
    vi.mocked(findStaffForPayroll).mockResolvedValue([tuan]);
    vi.mocked(getMonthHours).mockResolvedValue([{ userId: 6, ...noHours, probationHours: 10, probationHolidayHours: 0 }]);

    const p = await getMonthlyPayroll("2026-11");

    expect(p.rows[0]).toMatchObject({ missingRate: false, shiftPay: 220000 });
  });

  it("chi tiết từng ngày: ngày trước khi lên chính thức tính mức thử việc, ngày lễ thử việc ×2", async () => {
    vi.mocked(findStaffById).mockResolvedValue(vy);
    vi.mocked(getMonthHours).mockResolvedValue([
      { userId: 7, morningHours: 8.5, afternoonHours: 0, morningHolidayHours: 0, afternoonHolidayHours: 0, probationHours: 18.5, probationHolidayHours: 10 },
    ]);
    vi.mocked(getRatesForMonth).mockResolvedValue([{ userId: 7, morningRate: 26000, afternoonRate: 28000 }]);
    vi.mocked(getUserMonthDays).mockResolvedValue([
      { date: "2026-11-01", off: false, shift: "MORNING", hours: 8.5, note: null, holiday: null },
      { date: "2026-11-02", off: false, shift: "AFTERNOON", hours: 10, note: null, holiday: "Lễ" },
      { date: "2026-11-03", off: false, shift: "MORNING", hours: 8.5, note: null, holiday: null },
    ]);

    const d = await getStaffMonthDetail(7, "2026-11");

    expect(getMonthHours).toHaveBeenCalledWith("2026-11", 7, new Map([[7, "2026-11-03"]]));
    expect(d?.days.map((x) => x.probation)).toEqual([true, true, false]);
    // 8,5 × 22.000; 10 × 22.000 × 2; 8,5 × 26.000
    expect(d?.days.map((x) => x.pay)).toEqual([187000, 440000, 221000]);
    // (18,5 + 10) × 22.000 + 8,5 × 26.000 = 627.000 + 221.000
    expect(d?.summary.shiftPay).toBe(848000);
  });
});
