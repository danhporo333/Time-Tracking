import { describe, expect, it } from "vitest";
import { calculatePay, calculateShiftPay } from "../utils";

const base = { bonus: 0, penalty: 0, meal: 0 };
const M = 26000;
const A = 28000;
const sh = (hours: number, rate: number, holidayHours = 0) => ({ hours, holidayHours, rate });

describe("calculatePay với ngày lễ nhân đôi lương ca", () => {
  it("ca sáng toàn bộ là ngày lễ: 8,5 giờ × 26.000 × 2 = 442.000", () => {
    expect(calculatePay({ ...base, shifts: [sh(8.5, M, 8.5)] })).toEqual({
      shiftPay: 442000,
      netPay: 442000,
    });
  });

  it("ca chiều ngày lễ: 10 giờ × 28.000 × 2 = 560.000", () => {
    expect(calculatePay({ ...base, shifts: [sh(10, A, 10)], probationHours: 0, probationHolidayHours: 0 }).shiftPay).toBe(560000);
  });

  it("tháng có cả ngày thường và ngày lễ: giờ lễ được cộng thêm một lần", () => {
    // Ngày thường 8,5 giờ sáng + ngày lễ 8,5 giờ sáng: morningHours = 17, phần lễ = 8,5
    // 17 × 26.000 + 8,5 × 26.000 = 442.000 + 221.000 = 663.000
    expect(calculatePay({ ...base, shifts: [sh(17, M, 8.5)] }).shiftPay).toBe(663000);
  });

  it("thưởng, phạt, ăn uống không nhân đôi", () => {
    const r = calculatePay({
      ...base,
      shifts: [sh(8.5, M, 8.5)],
      bonus: 50000,
      penalty: 20000,
      meal: 30000,
    });
    expect(r).toEqual({ shiftPay: 442000, netPay: 442000 + 50000 - 20000 - 30000 });
  });

  it("ca thứ ba ngày lễ: 6 giờ × 30.000 × 2 = 360.000", () => {
    expect(calculatePay({ ...base, shifts: [sh(0, M), sh(0, A), sh(6, 30000, 6)] }).shiftPay).toBe(360000);
  });

  it("không có giờ lễ thì giống công thức cũ", () => {
    expect(calculatePay({ ...base, shifts: [sh(8.5, M), sh(10, A)] }).shiftPay).toBe(221000 + 280000);
  });
});

describe("calculateShiftPay", () => {
  it("ngày thường giữ nguyên", () => {
    expect(calculateShiftPay(8.5, 26000)).toBe(221000);
  });

  it("ngày lễ nhân đôi", () => {
    expect(calculateShiftPay(8.5, 26000, true)).toBe(442000);
  });
});
