import { Prisma } from "@prisma/client";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../queries", () => ({
  findActiveStaff: vi.fn(),
  findActiveShifts: vi.fn(),
  findMonthSetting: vi.fn(),
  insertMonthSetting: vi.fn(),
  updateMonthSetting: vi.fn(),
  findRatesByMonth: vi.fn(),
  insertRates: vi.fn(),
  updateRates: vi.fn(),
}));

import * as queries from "../queries";
import {
  autoEnsureMonthRates,
  ensureMonthRatesFor,
  getMonthlyRates,
  getProbationRate,
  getRatesForMonth,
  saveProbationRateFor,
  saveRatesFor,
} from "../service";

const staff = (id: number, defaultRate: number | null = null) => ({
  id,
  username: `u${id}`,
  fullName: `NV ${id}`,
  defaultRate,
  isProbation: false,
});

type RateRow = { userId: number; shiftId: number; rate: number };

const shift1 = { id: 1, name: "Ca sáng", defaultRate: 24000, isSystem: true };
const shift2 = { id: 2, name: "Ca chiều", defaultRate: 26000, isSystem: true };
const shift3 = { id: 3, name: "Ca tối", defaultRate: 30000, isSystem: false };

// Hai mức (ca 1, ca 2) của một nhân viên.
const userRates = (userId: number, r1: number, r2: number): RateRow[] => [
  { userId, shiftId: 1, rate: r1 },
  { userId, shiftId: 2, rate: r2 },
];

function mockMonths(byMonth: Record<string, RateRow[]>) {
  vi.mocked(queries.findRatesByMonth).mockImplementation(((m: string) => Promise.resolve(byMonth[m] ?? [])) as never);
}

function insertedRows() {
  return vi.mocked(queries.insertRates).mock.calls[0][0];
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(queries.findActiveShifts).mockResolvedValue([shift1, shift2]);
  vi.mocked(queries.insertRates).mockImplementation(((rows: unknown[]) => Promise.resolve({ count: rows.length })) as never);
  vi.mocked(queries.findMonthSetting).mockResolvedValue(null);
  vi.mocked(queries.insertMonthSetting).mockResolvedValue({ count: 1 });
});

describe("ensureMonthRatesFor", () => {
  it("chép từ tháng trước, rồi lương mặc định nhân viên, rồi mức mặc định ca", async () => {
    vi.mocked(queries.findActiveStaff).mockResolvedValue([staff(1), staff(2, 27000), staff(3)]);
    mockMonths({ "2026-10": userRates(1, 26000, 28000) });

    const r = await ensureMonthRatesFor("2026-11");

    expect(r).toEqual({ success: true, data: { created: 6 } });
    expect(queries.insertRates).toHaveBeenCalledWith([
      { userId: 1, month: "2026-11", shiftId: 1, rate: 26000 },
      { userId: 1, month: "2026-11", shiftId: 2, rate: 28000 },
      { userId: 2, month: "2026-11", shiftId: 1, rate: 27000 },
      { userId: 2, month: "2026-11", shiftId: 2, rate: 27000 },
      { userId: 3, month: "2026-11", shiftId: 1, rate: 24000 },
      { userId: 3, month: "2026-11", shiftId: 2, rate: 26000 },
    ]);
  });

  it("không ghi đè dòng đã có của tháng", async () => {
    vi.mocked(queries.findActiveStaff).mockResolvedValue([staff(1), staff(2)]);
    mockMonths({
      "2026-11": userRates(1, 30000, 32000),
      "2026-10": userRates(1, 26000, 28000),
    });

    await ensureMonthRatesFor("2026-11");

    expect(insertedRows().map((x) => x.userId)).toEqual([2, 2]);
  });

  it("chạy lại khi đã đủ dòng thì không ghi gì", async () => {
    vi.mocked(queries.findActiveStaff).mockResolvedValue([staff(1)]);
    mockMonths({ "2026-11": userRates(1, 24000, 26000) });

    const r = await ensureMonthRatesFor("2026-11");

    expect(r).toEqual({ success: true, data: { created: 0 } });
    expect(queries.insertRates).not.toHaveBeenCalled();
  });

  it("tháng đầu năm lấy tháng 12 năm trước", async () => {
    vi.mocked(queries.findActiveStaff).mockResolvedValue([staff(1)]);
    mockMonths({ "2025-12": userRates(1, 25000, 27000) });

    await ensureMonthRatesFor("2026-01");

    expect(insertedRows()).toEqual([
      { userId: 1, month: "2026-01", shiftId: 1, rate: 25000 },
      { userId: 1, month: "2026-01", shiftId: 2, rate: 27000 },
    ]);
  });

  it("ca mới thêm lấy mức mặc định của ca ngay cả khi chỉ có mức của tháng này", async () => {
    vi.mocked(queries.findActiveShifts).mockResolvedValue([shift1, shift2, shift3]);
    vi.mocked(queries.findActiveStaff).mockResolvedValue([staff(1, 27000)]);
    mockMonths({ "2026-11": userRates(1, 25000, 27000) });

    const r = await ensureMonthRatesFor("2026-11");

    expect(r).toEqual({ success: true, data: { created: 1 } });
    expect(insertedRows()).toEqual([{ userId: 1, month: "2026-11", shiftId: 3, rate: 30000 }]);
  });

  it("ca mới thêm: tháng mới copy tháng trước cho ca cũ, ca mới lấy mặc định của ca", async () => {
    vi.mocked(queries.findActiveShifts).mockResolvedValue([shift1, shift2, shift3]);
    vi.mocked(queries.findActiveStaff).mockResolvedValue([staff(1, 27000)]);
    mockMonths({ "2026-10": userRates(1, 25000, 27000) });

    await ensureMonthRatesFor("2026-11");

    expect(insertedRows()).toEqual([
      { userId: 1, month: "2026-11", shiftId: 1, rate: 25000 },
      { userId: 1, month: "2026-11", shiftId: 2, rate: 27000 },
      { userId: 1, month: "2026-11", shiftId: 3, rate: 30000 },
    ]);
  });

  it("không có ca nào đang dùng trả COMMON_003, không ghi gì", async () => {
    vi.mocked(queries.findActiveShifts).mockResolvedValue([]);
    vi.mocked(queries.findActiveStaff).mockResolvedValue([staff(1)]);
    mockMonths({});

    const r = await ensureMonthRatesFor("2026-11");

    expect(r.success === false && r.error.code).toBe("COMMON_003");
    expect(queries.insertRates).not.toHaveBeenCalled();
  });
});

describe("getMonthlyRates", () => {
  it("trả danh sách ca đang dùng và mức theo mã ca; người chưa có dòng có rates rỗng", async () => {
    vi.mocked(queries.findActiveStaff).mockResolvedValue([staff(1), staff(2)]);
    mockMonths({ "2026-11": userRates(1, 24000, 26000) });

    const { shifts, rows } = await getMonthlyRates("2026-11");

    expect(shifts).toEqual([
      { id: 1, name: "Ca sáng" },
      { id: 2, name: "Ca chiều" },
    ]);
    expect(rows[0]).toMatchObject({ userId: 1, rates: { 1: 24000, 2: 26000 } });
    expect(rows[1]).toMatchObject({ userId: 2, rates: {} });
  });
});

describe("getRatesForMonth", () => {
  it("gom mức theo nhân viên, có thể lọc theo một nhân viên", async () => {
    mockMonths({ "2026-11": [...userRates(1, 24000, 26000), ...userRates(2, 25000, 27000)] });

    expect(await getRatesForMonth("2026-11")).toEqual([
      { userId: 1, rates: { 1: 24000, 2: 26000 } },
      { userId: 2, rates: { 1: 25000, 2: 27000 } },
    ]);
    expect(await getRatesForMonth("2026-11", 2)).toEqual([{ userId: 2, rates: { 1: 25000, 2: 27000 } }]);
  });
});

describe("saveRatesFor", () => {
  it("người chưa có dòng của tháng trả RATE_002, không ghi DB", async () => {
    mockMonths({ "2026-11": userRates(1, 24000, 26000) });
    const r = await saveRatesFor("2026-11", [{ userId: 2, rates: [{ shiftId: 1, rate: 1 }] }]);
    expect(r.success === false && r.error.code).toBe("RATE_002");
    expect(queries.updateRates).not.toHaveBeenCalled();
  });

  it("ca chưa có mức của người đó trả RATE_002", async () => {
    mockMonths({ "2026-11": userRates(1, 24000, 26000) });
    const r = await saveRatesFor("2026-11", [{ userId: 1, rates: [{ shiftId: 3, rate: 1 }] }]);
    expect(r.success === false && r.error.code).toBe("RATE_002");
    expect(queries.updateRates).not.toHaveBeenCalled();
  });

  it("lưu thành công, gọi updateRates với từng (nhân viên, ca)", async () => {
    mockMonths({ "2026-11": userRates(1, 24000, 26000) });
    vi.mocked(queries.updateRates).mockResolvedValue([] as never);
    const r = await saveRatesFor("2026-11", [
      {
        userId: 1,
        rates: [
          { shiftId: 1, rate: 27000 },
          { shiftId: 2, rate: 29000 },
        ],
      },
    ]);
    expect(r).toEqual({ success: true, data: { saved: 1 } });
    expect(queries.updateRates).toHaveBeenCalledWith("2026-11", [
      { userId: 1, shiftId: 1, rate: 27000 },
      { userId: 1, shiftId: 2, rate: 29000 },
    ]);
  });

  it("dòng bị xóa giữa chừng (P2025) trả RATE_002", async () => {
    mockMonths({ "2026-11": userRates(1, 24000, 26000) });
    vi.mocked(queries.updateRates).mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError("x", { code: "P2025", clientVersion: "6" }),
    );
    const r = await saveRatesFor("2026-11", [{ userId: 1, rates: [{ shiftId: 1, rate: 27000 }] }]);
    expect(r.success === false && r.error.code).toBe("RATE_002");
  });
});

describe("autoEnsureMonthRates", () => {
  // 05/11/2026 giờ Việt Nam
  const now = new Date("2026-11-05T03:00:00Z");

  it("tháng hiện tại: tự tạo mức còn thiếu", async () => {
    vi.mocked(queries.findActiveStaff).mockResolvedValue([staff(1), staff(2)]);
    mockMonths({ "2026-10": userRates(1, 26000, 28000) });

    const r = await autoEnsureMonthRates("2026-11", now);

    expect(r).toEqual({ created: 4 });
    expect(queries.insertRates).toHaveBeenCalledTimes(1);
  });

  it("tháng đã qua hoặc chưa tới: không tự tạo, không đọc DB", async () => {
    expect(await autoEnsureMonthRates("2026-10", now)).toEqual({ created: 0 });
    expect(await autoEnsureMonthRates("2026-12", now)).toEqual({ created: 0 });
    expect(queries.findActiveStaff).not.toHaveBeenCalled();
    expect(queries.insertRates).not.toHaveBeenCalled();
  });

  it("đã đủ mức thì không ghi gì, gọi lại nhiều lần vẫn an toàn", async () => {
    vi.mocked(queries.findActiveStaff).mockResolvedValue([staff(1)]);
    mockMonths({ "2026-11": userRates(1, 24000, 26000) });

    expect(await autoEnsureMonthRates("2026-11", now)).toEqual({ created: 0 });
    expect(await autoEnsureMonthRates("2026-11", now)).toEqual({ created: 0 });
    expect(queries.insertRates).not.toHaveBeenCalled();
  });

  it("không có ca nào đang dùng thì không ném lỗi, trả 0", async () => {
    vi.mocked(queries.findActiveStaff).mockResolvedValue([staff(1)]);
    vi.mocked(queries.findActiveShifts).mockResolvedValue([]);
    mockMonths({});

    expect(await autoEnsureMonthRates("2026-11", now)).toEqual({ created: 0 });
  });

  it("tháng 31/10 giờ UTC đã sang 01/11 giờ Việt Nam: tính theo giờ Việt Nam", async () => {
    vi.mocked(queries.findActiveStaff).mockResolvedValue([staff(1)]);
    mockMonths({});
    const lateOct = new Date("2026-10-31T20:00:00Z");

    expect((await autoEnsureMonthRates("2026-11", lateOct)).created).toBe(2);
    expect(await autoEnsureMonthRates("2026-10", lateOct)).toEqual({ created: 0 });
  });
});

describe("mức thử việc theo tháng", () => {
  function mockSettings(byMonth: Record<string, number>) {
    vi.mocked(queries.findMonthSetting).mockImplementation(((m: string) =>
      Promise.resolve(byMonth[m] === undefined ? null : { month: m, probationRate: byMonth[m] })) as never);
  }
  beforeEach(() => {
    vi.mocked(queries.findActiveStaff).mockResolvedValue([]);
    mockMonths({});
  });

  it("tháng chưa có và không có tháng trước: tạo mức mặc định 22.000", async () => {
    await ensureMonthRatesFor("2026-11");
    expect(queries.insertMonthSetting).toHaveBeenCalledWith("2026-11", 22000);
  });

  it("chép mức thử việc từ tháng trước", async () => {
    mockSettings({ "2026-10": 23000 });
    await ensureMonthRatesFor("2026-11");
    expect(queries.insertMonthSetting).toHaveBeenCalledWith("2026-11", 23000);
  });

  it("tháng đã có mức thử việc thì không ghi đè", async () => {
    mockSettings({ "2026-11": 25000, "2026-10": 23000 });
    await ensureMonthRatesFor("2026-11");
    expect(queries.insertMonthSetting).not.toHaveBeenCalled();
  });

  it("getProbationRate trả null khi tháng chưa có", async () => {
    mockSettings({ "2026-11": 22000 });
    expect(await getProbationRate("2026-11")).toBe(22000);
    expect(await getProbationRate("2026-12")).toBeNull();
  });

  it("saveProbationRateFor: tháng chưa có trả RATE_002, có thì lưu", async () => {
    mockSettings({ "2026-11": 22000 });
    vi.mocked(queries.updateMonthSetting).mockResolvedValue({} as never);

    const missing = await saveProbationRateFor("2026-12", 24000);
    expect(missing.success === false && missing.error.code).toBe("RATE_002");

    expect(await saveProbationRateFor("2026-11", 24000)).toEqual({ success: true, data: { probationRate: 24000 } });
    expect(queries.updateMonthSetting).toHaveBeenCalledWith("2026-11", 24000);
  });
});
