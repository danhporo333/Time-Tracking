import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../queries", () => ({
  findActiveStaff: vi.fn(),
  findStaffByIds: vi.fn(),
  findShifts: vi.fn(),
  findEntriesByDate: vi.fn(),
  replaceDayEntries: vi.fn(),
  findHolidayByDate: vi.fn(),
  findHolidaysInMonth: vi.fn(),
  replaceHolidayDay: vi.fn(),
  sumHoursByUserAndShiftOnDates: vi.fn(),
}));

import * as queries from "../queries";
import { getDayEntries, saveDayEntriesFor } from "../service";

const shifts = [
  { id: 1, name: "Sáng", defaultHours: 8.5, isActive: true },
  { id: 2, name: "Chiều", defaultHours: 10, isActive: true },
  { id: 3, name: "Tối", defaultHours: 6, isActive: true },
  { id: 4, name: "Đêm", defaultHours: 8, isActive: false },
];

function errorCode(r: { success: boolean; error?: { code: string } }) {
  return r.success ? null : r.error?.code;
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(queries.findShifts).mockResolvedValue(shifts as never);
  vi.mocked(queries.findStaffByIds).mockImplementation(((ids: number[]) =>
    Promise.resolve(ids.map((id) => ({ id, role: "STAFF", isActive: true })))) as never);
  vi.mocked(queries.replaceDayEntries).mockResolvedValue([] as never);
});

describe("saveDayEntriesFor", () => {
  it("một người làm cả hai ca trong ngày: hai dòng, ca chiều tính vào cùng ngày", async () => {
    const r = await saveDayEntriesFor("2026-11-05", [
      { userId: 3, off: false, shifts: [{ shiftId: 1, hours: 8.5 }, { shiftId: 2, hours: 10, note: "tăng ca" }] },
    ]);
    expect(r).toEqual({ success: true, data: { saved: 1 } });
    expect(queries.replaceDayEntries).toHaveBeenCalledWith("2026-11-05", [3], [
      { userId: 3, shiftId: 1, hours: 8.5, isOff: false, note: null },
      { userId: 3, shiftId: 2, hours: 10, isOff: false, note: "tăng ca" },
    ]);
  });

  it("ngày Off: một dòng không có ca, giờ bằng 0", async () => {
    await saveDayEntriesFor("2026-11-05", [{ userId: 5, off: true, shifts: [] }]);
    expect(queries.replaceDayEntries).toHaveBeenCalledWith("2026-11-05", [5], [
      { userId: 5, shiftId: null, hours: 0, isOff: true, note: null },
    ]);
  });

  it("người không tích gì: không có dòng mới nhưng vẫn xóa dòng cũ", async () => {
    await saveDayEntriesFor("2026-11-05", [{ userId: 6, off: false, shifts: [] }]);
    expect(queries.replaceDayEntries).toHaveBeenCalledWith("2026-11-05", [6], []);
  });

  it("vừa Off vừa có ca trả ATT_002, không ghi DB", async () => {
    const r = await saveDayEntriesFor("2026-11-05", [{ userId: 3, off: true, shifts: [{ shiftId: 1, hours: 8 }] }]);
    expect(errorCode(r)).toBe("ATT_002");
    expect(queries.replaceDayEntries).not.toHaveBeenCalled();
  });

  it("nhân viên đã nghỉ việc trả ATT_003", async () => {
    vi.mocked(queries.findStaffByIds).mockResolvedValue([{ id: 3, role: "STAFF", isActive: false }] as never);
    const r = await saveDayEntriesFor("2026-11-05", [{ userId: 3, off: false, shifts: [{ shiftId: 1, hours: 8 }] }]);
    expect(errorCode(r)).toBe("ATT_003");
    expect(queries.replaceDayEntries).not.toHaveBeenCalled();
  });

  it("không có nhân viên hoặc là chủ quán trả STAFF_002", async () => {
    vi.mocked(queries.findStaffByIds).mockResolvedValue([{ id: 1, role: "OWNER", isActive: true }] as never);
    expect(errorCode(await saveDayEntriesFor("2026-11-05", [{ userId: 1, off: true, shifts: [] }]))).toBe("STAFF_002");
    vi.mocked(queries.findStaffByIds).mockResolvedValue([]);
    expect(errorCode(await saveDayEntriesFor("2026-11-05", [{ userId: 9, off: true, shifts: [] }]))).toBe("STAFF_002");
  });

  it("một người xuất hiện hai lần trả COMMON_001", async () => {
    const r = await saveDayEntriesFor("2026-11-05", [
      { userId: 3, off: true, shifts: [] },
      { userId: 3, off: false, shifts: [{ shiftId: 1, hours: 8 }] },
    ]);
    expect(errorCode(r)).toBe("COMMON_001");
  });

  it("một người lỗi thì không ghi ai cả", async () => {
    vi.mocked(queries.findStaffByIds).mockResolvedValue([
      { id: 3, role: "STAFF", isActive: true },
      { id: 4, role: "STAFF", isActive: false },
    ] as never);
    await saveDayEntriesFor("2026-11-05", [
      { userId: 3, off: true, shifts: [] },
      { userId: 4, off: true, shifts: [] },
    ]);
    expect(queries.replaceDayEntries).not.toHaveBeenCalled();
  });
});

describe("getDayEntries", () => {
  it("ghép dòng chấm công vào từng nhân viên", async () => {
    vi.mocked(queries.findActiveStaff).mockResolvedValue([
      { id: 3, username: "hoang", fullName: "Hoàng" },
      { id: 4, username: "lan", fullName: "Lan" },
      { id: 5, username: "minh", fullName: "Minh" },
    ]);
    vi.mocked(queries.findEntriesByDate).mockResolvedValue([
      { userId: 3, isOff: false, hours: 5.5, note: "về sớm", shiftId: 1 },
      { userId: 3, isOff: false, hours: 10, note: null, shiftId: 2 },
      { userId: 4, isOff: true, hours: 0, note: null, shiftId: null },
    ] as never);

    const view = await getDayEntries("2026-11-05");

    expect(view.shifts).toEqual([
      { id: 1, name: "Sáng", defaultHours: 8.5, isActive: true },
      { id: 2, name: "Chiều", defaultHours: 10, isActive: true },
      { id: 3, name: "Tối", defaultHours: 6, isActive: true },
    ]);
    expect(view.rows[0]).toMatchObject({
      userId: 3,
      off: false,
      shifts: { 1: { hours: 5.5, note: "về sớm" }, 2: { hours: 10, note: null } },
    });
    expect(view.rows[1]).toMatchObject({ userId: 4, off: true, shifts: {} });
    expect(view.rows[2]).toMatchObject({ userId: 5, off: false, shifts: {} });
  });

  it("ca đã ẩn vẫn hiện nếu ngày đó đã có người chấm", async () => {
    vi.mocked(queries.findActiveStaff).mockResolvedValue([{ id: 3, username: "hoang", fullName: "Hoàng" }]);
    vi.mocked(queries.findEntriesByDate).mockResolvedValue([
      { userId: 3, isOff: false, hours: 8, note: null, shiftId: 4 },
    ] as never);

    const view = await getDayEntries("2026-11-05");

    expect(view.shifts.map((s) => s.id)).toEqual([1, 2, 3, 4]);
    expect(view.rows[0].shifts).toEqual({ 4: { hours: 8, note: null } });
  });
});

describe("ca động (ca thứ ba)", () => {
  it("ca ẩn chỉ được lưu lại cho người đã chấm ca đó trong ngày", async () => {
    vi.mocked(queries.findEntriesByDate).mockResolvedValue([
      { userId: 3, isOff: false, hours: 8, note: null, shiftId: 4 },
    ] as never);
    const shifts = [{ shiftId: 4, hours: 7 }];
    expect(errorCode(await saveDayEntriesFor("2026-11-05", [{ userId: 5, off: false, shifts }]))).toBe("SHIFT_005");
    expect(queries.replaceDayEntries).not.toHaveBeenCalled();
    expect(await saveDayEntriesFor("2026-11-05", [{ userId: 3, off: false, shifts }])).toMatchObject({ success: true });
  });
  it("lưu ca 3 cùng ca khác trong ngày: một dòng cho mỗi ca", async () => {
    const r = await saveDayEntriesFor("2026-11-05", [
      { userId: 3, off: false, shifts: [{ shiftId: 1, hours: 8.5 }, { shiftId: 3, hours: 6, note: "ca tối" }] },
    ]);
    expect(r).toEqual({ success: true, data: { saved: 1 } });
    expect(queries.replaceDayEntries).toHaveBeenCalledWith("2026-11-05", [3], [
      { userId: 3, shiftId: 1, hours: 8.5, isOff: false, note: null },
      { userId: 3, shiftId: 3, hours: 6, isOff: false, note: "ca tối" },
    ]);
  });

  it("mã ca không tồn tại trả SHIFT_004, không ghi DB", async () => {
    const r = await saveDayEntriesFor("2026-11-05", [
      { userId: 3, off: false, shifts: [{ shiftId: 99, hours: 6 }] },
    ]);
    expect(errorCode(r)).toBe("SHIFT_004");
    expect(queries.replaceDayEntries).not.toHaveBeenCalled();
  });

  it("một ca chọn hai lần trả COMMON_001", async () => {
    const r = await saveDayEntriesFor("2026-11-05", [
      { userId: 3, off: false, shifts: [{ shiftId: 3, hours: 6 }, { shiftId: 3, hours: 2 }] },
    ]);
    expect(errorCode(r)).toBe("COMMON_001");
    expect(queries.replaceDayEntries).not.toHaveBeenCalled();
  });
});
