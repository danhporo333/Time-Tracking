import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/auth", () => ({ requireOwner: vi.fn() }));
vi.mock("../service", () => ({
  ensureMonthRatesFor: vi.fn(),
  saveRatesFor: vi.fn(),
  saveProbationRateFor: vi.fn(),
}));

import { requireOwner } from "@/lib/auth";
import { ensureMonthRates, saveMonthlyRates, saveProbationRate } from "../actions";
import * as service from "../service";

function form(values: [string, string][]) {
  const f = new FormData();
  for (const [k, v] of values) f.append(k, v);
  return f;
}

beforeEach(() => vi.clearAllMocks());

describe("kiểm tra quyền", () => {
  it("người không phải chủ quán bị chặn, service không được gọi", async () => {
    vi.mocked(requireOwner).mockRejectedValue(new Error("NEXT_REDIRECT"));
    await expect(ensureMonthRates(undefined, form([["month", "2026-11"]]))).rejects.toThrow("NEXT_REDIRECT");
    await expect(saveMonthlyRates(undefined, form([["month", "2026-11"]]))).rejects.toThrow("NEXT_REDIRECT");
    expect(service.ensureMonthRatesFor).not.toHaveBeenCalled();
    expect(service.saveRatesFor).not.toHaveBeenCalled();
  });
});

describe("validate", () => {
  beforeEach(() => vi.mocked(requireOwner).mockResolvedValue({} as never));

  it("tháng sai định dạng trả COMMON_002", async () => {
    const r = await ensureMonthRates(undefined, form([["month", "2026-13"]]));
    expect(r.success === false && r.error.code).toBe("COMMON_002");
    expect(service.ensureMonthRatesFor).not.toHaveBeenCalled();
  });

  it("mức lương không phải số nguyên dương trả RATE_001", async () => {
    const r = await saveMonthlyRates(
      undefined,
      form([
        ["month", "2026-11"],
        ["pair", "1:1"], ["rate-1-1", "-5"],
        ["pair", "1:2"], ["rate-1-2", "26000"],
      ]),
    );
    expect(r.success === false && r.error.code).toBe("RATE_001");
    expect(service.saveRatesFor).not.toHaveBeenCalled();
  });

  it("gom mức của nhiều nhân viên rồi gọi service", async () => {
    vi.mocked(service.saveRatesFor).mockResolvedValue({ success: true, data: { saved: 2 } });
    await saveMonthlyRates(
      undefined,
      form([
        ["month", "2026-11"],
        ["pair", "1:1"], ["rate-1-1", "25000"],
        ["pair", "1:2"], ["rate-1-2", "27000"],
        ["pair", "2:1"], ["rate-2-1", "24000"],
        ["pair", "2:2"], ["rate-2-2", "26000"],
        ["pair", "2:3"], ["rate-2-3", "30000"],
      ]),
    );
    expect(service.saveRatesFor).toHaveBeenCalledWith("2026-11", [
      {
        userId: 1,
        rates: [
          { shiftId: 1, rate: 25000 },
          { shiftId: 2, rate: 27000 },
        ],
      },
      {
        userId: 2,
        rates: [
          { shiftId: 1, rate: 24000 },
          { shiftId: 2, rate: 26000 },
          { shiftId: 3, rate: 30000 },
        ],
      },
    ]);
  });

  it("không có cặp nào thì trả COMMON_001, không gọi service", async () => {
    const r = await saveMonthlyRates(undefined, form([["month", "2026-11"]]));
    expect(r.success === false && r.error.code).toBe("COMMON_001");
    expect(service.saveRatesFor).not.toHaveBeenCalled();
  });

  it("mã ca sai trả COMMON_001", async () => {
    const r = await saveMonthlyRates(
      undefined,
      form([["month", "2026-11"], ["pair", "1:abc"], ["rate-1-abc", "25000"]]),
    );
    expect(r.success === false && r.error.code).toBe("COMMON_001");
    expect(service.saveRatesFor).not.toHaveBeenCalled();
  });
});

describe("saveProbationRate", () => {
  beforeEach(() => {
    vi.mocked(requireOwner).mockResolvedValue({} as never);
  });

  it("người không phải chủ quán bị chặn", async () => {
    vi.mocked(requireOwner).mockRejectedValue(new Error("NEXT_REDIRECT"));
    await expect(saveProbationRate(undefined, form([["month", "2026-11"], ["probationRate", "22000"]]))).rejects.toThrow("NEXT_REDIRECT");
    expect(service.saveProbationRateFor).not.toHaveBeenCalled();
  });

  it.each(["0", "-1", "abc", "22.5", ""])("mức %s không hợp lệ trả RATE_001", async (v) => {
    const r = await saveProbationRate(undefined, form([["month", "2026-11"], ["probationRate", v]]));
    expect(r.success === false && r.error.code).toBe("RATE_001");
    expect(service.saveProbationRateFor).not.toHaveBeenCalled();
  });

  it("tháng sai định dạng trả COMMON_002", async () => {
    const r = await saveProbationRate(undefined, form([["month", "2026-13"], ["probationRate", "22000"]]));
    expect(r.success === false && r.error.code).toBe("COMMON_002");
  });

  it("hợp lệ thì gọi service với số", async () => {
    vi.mocked(service.saveProbationRateFor).mockResolvedValue({ success: true, data: { probationRate: 23000 } });
    const r = await saveProbationRate(undefined, form([["month", "2026-11"], ["probationRate", "23000"]]));
    expect(r.success).toBe(true);
    expect(service.saveProbationRateFor).toHaveBeenCalledWith("2026-11", 23000);
  });
});
