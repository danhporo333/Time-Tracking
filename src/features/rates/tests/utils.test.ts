import { describe, expect, it } from "vitest";
import { resolveInitialRate } from "../utils";

describe("resolveInitialRate", () => {
  it("ưu tiên mức của chính ca này ở tháng trước", () => {
    expect(
      resolveInitialRate({ previous: 26000, hadPreviousMonth: true, userDefaultRate: 27000, shiftDefaultRate: 24000 }),
    ).toBe(26000);
  });
  it("nhân viên chưa có tháng trước thì dùng lương mặc định mọi ca của nhân viên", () => {
    expect(
      resolveInitialRate({ previous: undefined, hadPreviousMonth: false, userDefaultRate: 27000, shiftDefaultRate: 24000 }),
    ).toBe(27000);
  });
  it("không có cả hai thì dùng mức mặc định của ca", () => {
    expect(
      resolveInitialRate({ previous: undefined, hadPreviousMonth: false, userDefaultRate: null, shiftDefaultRate: 24000 }),
    ).toBe(24000);
  });
  it("ca mới thêm: nhân viên đã có tháng trước thì lấy mức mặc định của ca, không dùng lương mặc định nhân viên", () => {
    expect(
      resolveInitialRate({ previous: undefined, hadPreviousMonth: true, userDefaultRate: 27000, shiftDefaultRate: 30000 }),
    ).toBe(30000);
  });
  it("mức tháng trước bằng 0 vẫn được giữ", () => {
    expect(
      resolveInitialRate({ previous: 0, hadPreviousMonth: true, userDefaultRate: 27000, shiftDefaultRate: 24000 }),
    ).toBe(0);
  });
});
