import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../queries", () => ({
  findAllShifts: vi.fn(),
  findShiftById: vi.fn(),
  updateShiftById: vi.fn(),
  createShiftRow: vi.fn(),
  countShiftEntries: vi.fn(),
  deleteShiftById: vi.fn(),
  setShiftActiveById: vi.fn(),
}));

import * as queries from "../queries";
import { createShift, deleteShift, setShiftActive } from "../service";

const row = (over: Record<string, unknown> = {}) => ({
  id: 3,
  code: "S1",
  name: "Ca tối",
  startTime: "18:00",
  endTime: "22:00",
  defaultHours: "4",
  defaultRate: 30000,
  isSystem: false,
  isActive: true,
  sortOrder: 3,
  ...over,
});

beforeEach(() => vi.clearAllMocks());

describe("createShift", () => {
  it("tạo ca và trả ShiftItem (số giờ đổi sang number)", async () => {
    vi.mocked(queries.createShiftRow).mockResolvedValue(row() as never);
    const input = { name: "Ca tối", startTime: "18:00", endTime: "22:00", defaultHours: 4, defaultRate: 30000 };

    const r = await createShift(input);

    expect(queries.createShiftRow).toHaveBeenCalledWith(input);
    expect(r).toEqual({
      success: true,
      data: {
        id: 3,
        code: "S1",
        name: "Ca tối",
        startTime: "18:00",
        endTime: "22:00",
        defaultHours: 4,
        defaultRate: 30000,
        isSystem: false,
        isActive: true,
      },
    });
  });
});

describe("deleteShift", () => {
  it("không tìm thấy ca trả COMMON_001", async () => {
    vi.mocked(queries.findShiftById).mockResolvedValue(null);
    const r = await deleteShift(9);
    expect(r.success === false && r.error.code).toBe("COMMON_001");
    expect(queries.deleteShiftById).not.toHaveBeenCalled();
  });

  it("ca gốc trả SHIFT_002, không xóa", async () => {
    vi.mocked(queries.findShiftById).mockResolvedValue({ id: 1, isSystem: true });
    const r = await deleteShift(1);
    expect(r.success === false && r.error.code).toBe("SHIFT_002");
    expect(queries.countShiftEntries).not.toHaveBeenCalled();
    expect(queries.deleteShiftById).not.toHaveBeenCalled();
  });

  it("ca đã có chấm công trả SHIFT_003, không xóa", async () => {
    vi.mocked(queries.findShiftById).mockResolvedValue({ id: 3, isSystem: false });
    vi.mocked(queries.countShiftEntries).mockResolvedValue(2);
    const r = await deleteShift(3);
    expect(r.success === false && r.error.code).toBe("SHIFT_003");
    expect(queries.deleteShiftById).not.toHaveBeenCalled();
  });

  it("ca chưa có chấm công thì xóa được", async () => {
    vi.mocked(queries.findShiftById).mockResolvedValue({ id: 3, isSystem: false });
    vi.mocked(queries.countShiftEntries).mockResolvedValue(0);
    vi.mocked(queries.deleteShiftById).mockResolvedValue([] as never);
    const r = await deleteShift(3);
    expect(r).toEqual({ success: true, data: { id: 3 } });
    expect(queries.deleteShiftById).toHaveBeenCalledWith(3);
  });
});

describe("setShiftActive", () => {
  it("không tìm thấy ca trả COMMON_001", async () => {
    vi.mocked(queries.findShiftById).mockResolvedValue(null);
    const r = await setShiftActive(9, false);
    expect(r.success === false && r.error.code).toBe("COMMON_001");
    expect(queries.setShiftActiveById).not.toHaveBeenCalled();
  });

  it("ẩn ca và dùng lại ca", async () => {
    vi.mocked(queries.findShiftById).mockResolvedValue({ id: 3, isSystem: false });
    vi.mocked(queries.setShiftActiveById).mockResolvedValueOnce(row({ isActive: false }) as never);
    const hidden = await setShiftActive(3, false);
    expect(queries.setShiftActiveById).toHaveBeenCalledWith(3, false);
    expect(hidden.success && hidden.data.isActive).toBe(false);

    vi.mocked(queries.setShiftActiveById).mockResolvedValueOnce(row({ isActive: true }) as never);
    const shown = await setShiftActive(3, true);
    expect(queries.setShiftActiveById).toHaveBeenLastCalledWith(3, true);
    expect(shown.success && shown.data.isActive).toBe(true);
  });
});
