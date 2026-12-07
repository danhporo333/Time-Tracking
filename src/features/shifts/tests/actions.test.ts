import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/auth", () => ({ requireOwner: vi.fn() }));
vi.mock("../service", () => ({
  updateShiftSettings: vi.fn(),
  createShift: vi.fn(),
  deleteShift: vi.fn(),
  setShiftActive: vi.fn(),
}));

import { revalidatePath } from "next/cache";
import { requireOwner } from "@/lib/auth";
import { createShift, deleteShift, setShiftActive, updateShift } from "../actions";
import * as service from "../service";

function form(values: Record<string, string>) {
  const f = new FormData();
  for (const [k, v] of Object.entries(values)) f.set(k, v);
  return f;
}

const valid = { id: "1", startTime: "07:30", endTime: "16:00", defaultHours: "8.5", defaultRate: "24000" };
const validNew = { name: "Ca tối", startTime: "18:00", endTime: "22:00", defaultHours: "4", defaultRate: "30000" };

beforeEach(() => vi.clearAllMocks());

describe("updateShift", () => {
  it("người không phải chủ quán bị chặn, service không được gọi", async () => {
    vi.mocked(requireOwner).mockRejectedValue(new Error("NEXT_REDIRECT"));
    await expect(updateShift(undefined, form(valid))).rejects.toThrow("NEXT_REDIRECT");
    expect(service.updateShiftSettings).not.toHaveBeenCalled();
  });

  it("dữ liệu sai trả SHIFT_001", async () => {
    vi.mocked(requireOwner).mockResolvedValue({} as never);
    const r = await updateShift(undefined, form({ ...valid, defaultHours: "30" }));
    expect(r.success === false && r.error.code).toBe("SHIFT_001");
    expect(service.updateShiftSettings).not.toHaveBeenCalled();
  });
});

describe("createShift", () => {
  it("người không phải chủ quán bị chặn", async () => {
    vi.mocked(requireOwner).mockRejectedValue(new Error("NEXT_REDIRECT"));
    await expect(createShift(undefined, form(validNew))).rejects.toThrow("NEXT_REDIRECT");
    expect(service.createShift).not.toHaveBeenCalled();
  });

  it.each([
    { name: "" },
    { name: "   " },
    { name: "a".repeat(51) },
    { defaultRate: "0" },
    { startTime: "25:00" },
  ])("dữ liệu sai %j trả SHIFT_001", async (over) => {
    vi.mocked(requireOwner).mockResolvedValue({} as never);
    const r = await createShift(undefined, form({ ...validNew, ...over }));
    expect(r.success === false && r.error.code).toBe("SHIFT_001");
    expect(service.createShift).not.toHaveBeenCalled();
  });

  it("hợp lệ thì gọi service với số và làm mới các trang", async () => {
    vi.mocked(requireOwner).mockResolvedValue({} as never);
    vi.mocked(service.createShift).mockResolvedValue({ success: true, data: {} as never });
    const r = await createShift(undefined, form(validNew));
    expect(r.success).toBe(true);
    expect(service.createShift).toHaveBeenCalledWith({
      name: "Ca tối",
      startTime: "18:00",
      endTime: "22:00",
      defaultHours: 4,
      defaultRate: 30000,
    });
    expect(revalidatePath).toHaveBeenCalledWith("/admin/shifts");
  });
});

describe("deleteShift", () => {
  it("người không phải chủ quán bị chặn", async () => {
    vi.mocked(requireOwner).mockRejectedValue(new Error("NEXT_REDIRECT"));
    await expect(deleteShift(undefined, form({ id: "3" }))).rejects.toThrow("NEXT_REDIRECT");
    expect(service.deleteShift).not.toHaveBeenCalled();
  });

  it.each(["", "abc", "0", "-1"])("mã ca %j sai trả COMMON_001", async (id) => {
    vi.mocked(requireOwner).mockResolvedValue({} as never);
    const r = await deleteShift(undefined, form({ id }));
    expect(r.success === false && r.error.code).toBe("COMMON_001");
    expect(service.deleteShift).not.toHaveBeenCalled();
  });

  it("thành công thì làm mới trang, thất bại thì không", async () => {
    vi.mocked(requireOwner).mockResolvedValue({} as never);
    vi.mocked(service.deleteShift).mockResolvedValueOnce({ success: true, data: { id: 3 } });
    expect((await deleteShift(undefined, form({ id: "3" }))).success).toBe(true);
    expect(service.deleteShift).toHaveBeenCalledWith(3);
    expect(revalidatePath).toHaveBeenCalledWith("/admin/shifts");

    vi.mocked(revalidatePath).mockClear();
    vi.mocked(service.deleteShift).mockResolvedValueOnce({
      success: false,
      error: { code: "SHIFT_003", message: "x" },
    } as never);
    const r = await deleteShift(undefined, form({ id: "3" }));
    expect(r.success === false && r.error.code).toBe("SHIFT_003");
    expect(revalidatePath).not.toHaveBeenCalled();
  });
});

describe("setShiftActive", () => {
  it("người không phải chủ quán bị chặn", async () => {
    vi.mocked(requireOwner).mockRejectedValue(new Error("NEXT_REDIRECT"));
    await expect(setShiftActive(undefined, form({ id: "3", active: "false" }))).rejects.toThrow("NEXT_REDIRECT");
    expect(service.setShiftActive).not.toHaveBeenCalled();
  });

  it("mã ca sai trả COMMON_001", async () => {
    vi.mocked(requireOwner).mockResolvedValue({} as never);
    const r = await setShiftActive(undefined, form({ id: "abc", active: "true" }));
    expect(r.success === false && r.error.code).toBe("COMMON_001");
    expect(service.setShiftActive).not.toHaveBeenCalled();
  });

  it("active=true dùng lại ca, giá trị khác thì ẩn ca", async () => {
    vi.mocked(requireOwner).mockResolvedValue({} as never);
    vi.mocked(service.setShiftActive).mockResolvedValue({ success: true, data: {} as never });
    await setShiftActive(undefined, form({ id: "3", active: "true" }));
    expect(service.setShiftActive).toHaveBeenLastCalledWith(3, true);
    await setShiftActive(undefined, form({ id: "3", active: "false" }));
    expect(service.setShiftActive).toHaveBeenLastCalledWith(3, false);
    await setShiftActive(undefined, form({ id: "3" }));
    expect(service.setShiftActive).toHaveBeenLastCalledWith(3, false);
  });
});
