import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/auth", () => ({ requireOwner: vi.fn() }));
vi.mock("../service", () => ({ saveDayEntriesFor: vi.fn() }));

import { requireOwner } from "@/lib/auth";
import { saveDayEntries } from "../actions";
import * as service from "../service";

function form(values: [string, string][]) {
  const f = new FormData();
  for (const [k, v] of values) f.append(k, v);
  return f;
}

beforeEach(() => vi.clearAllMocks());

describe("saveDayEntries", () => {
  it("người không phải chủ quán bị chặn, service không được gọi", async () => {
    vi.mocked(requireOwner).mockRejectedValue(new Error("NEXT_REDIRECT"));
    await expect(saveDayEntries(undefined, form([["date", "2026-11-05"]]))).rejects.toThrow("NEXT_REDIRECT");
    expect(service.saveDayEntriesFor).not.toHaveBeenCalled();
  });

  describe("với chủ quán", () => {
    beforeEach(() => vi.mocked(requireOwner).mockResolvedValue({} as never));

    it("ngày sai trả COMMON_002", async () => {
      const r = await saveDayEntries(undefined, form([["date", "2026-02-30"], ["userId", "3"]]));
      expect(r.success === false && r.error.code).toBe("COMMON_002");
    });

    it("số giờ sai trả ATT_001", async () => {
      const r = await saveDayEntries(
        undefined,
        form([["date", "2026-11-05"], ["userId", "3"], ["shift-1-3", "on"], ["hours-1-3", "25"], ["note-1-3", ""], ["shiftId", "1"]]),
      );
      expect(r.success === false && r.error.code).toBe("ATT_001");
      expect(service.saveDayEntriesFor).not.toHaveBeenCalled();
    });

    it("gom ca, Off của từng người từ form rồi gọi service", async () => {
      vi.mocked(service.saveDayEntriesFor).mockResolvedValue({ success: true, data: { saved: 3 } });
      await saveDayEntries(
        undefined,
        form([
          ["date", "2026-11-05"],
          ["shiftId", "1"], ["shiftId", "2"], ["shiftId", "3"],
          ["userId", "3"], ["shift-1-3", "on"], ["hours-1-3", "8,5"], ["note-1-3", ""],
          ["shift-2-3", "on"], ["hours-2-3", "10"], ["note-2-3", ""],
          ["shift-3-3", "on"], ["hours-3-3", "6"], ["note-3-3", ""],
          ["userId", "4"], ["off-4", "on"],
          ["userId", "5"],
        ]),
      );
      expect(service.saveDayEntriesFor).toHaveBeenCalledWith("2026-11-05", [
        {
          userId: 3,
          off: false,
          shifts: [
            { shiftId: 1, hours: 8.5, note: undefined },
            { shiftId: 2, hours: 10, note: undefined },
            { shiftId: 3, hours: 6, note: undefined },
          ],
        },
        { userId: 4, off: true, shifts: [] },
        { userId: 5, off: false, shifts: [] },
      ], null);
    });
  });
});
