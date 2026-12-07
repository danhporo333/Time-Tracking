import { describe, expect, it } from "vitest";
import { createShiftSchema, shiftIdSchema, updateShiftSchema } from "../schemas";

const base = { id: "1", startTime: "07:30", endTime: "16:00", defaultHours: "8,5", defaultRate: "24000" };

describe("updateShiftSchema", () => {
  it("chấp nhận dữ liệu hợp lệ, đổi dấu phẩy thành số", () => {
    expect(updateShiftSchema.parse(base)).toEqual({
      id: 1,
      startTime: "07:30",
      endTime: "16:00",
      defaultHours: 8.5,
      defaultRate: 24000,
    });
  });
  it("chấp nhận ca chiều kết thúc 02:00", () => {
    expect(updateShiftSchema.safeParse({ ...base, startTime: "16:00", endTime: "02:00", defaultHours: "10" }).success).toBe(true);
  });
  it.each(["0", "-1", "24.5", "abc", "8.555", ""])("từ chối số giờ %s", (v) => {
    expect(updateShiftSchema.safeParse({ ...base, defaultHours: v }).success).toBe(false);
  });
  it("chấp nhận đúng 24 giờ", () => {
    expect(updateShiftSchema.safeParse({ ...base, defaultHours: "24" }).success).toBe(true);
  });
  it.each(["7:30", "25:00", "07:60", "abc", ""])("từ chối giờ %s", (v) => {
    expect(updateShiftSchema.safeParse({ ...base, startTime: v }).success).toBe(false);
  });
  it.each(["0", "-1", "24000.5", "abc"])("từ chối mức mặc định %s", (v) => {
    expect(updateShiftSchema.safeParse({ ...base, defaultRate: v }).success).toBe(false);
  });
});

const newShift = { name: "Ca tối", startTime: "18:00", endTime: "22:00", defaultHours: "4", defaultRate: "30000" };

describe("createShiftSchema", () => {
  it("chấp nhận dữ liệu hợp lệ, cắt khoảng trắng tên và đổi sang số", () => {
    expect(createShiftSchema.parse({ ...newShift, name: "  Ca tối  ", defaultHours: "4,5" })).toEqual({
      name: "Ca tối",
      startTime: "18:00",
      endTime: "22:00",
      defaultHours: 4.5,
      defaultRate: 30000,
    });
  });
  it.each(["", "   "])("từ chối tên rỗng %j", (v) => {
    expect(createShiftSchema.safeParse({ ...newShift, name: v }).success).toBe(false);
  });
  it("tên tối đa 50 ký tự", () => {
    expect(createShiftSchema.safeParse({ ...newShift, name: "a".repeat(50) }).success).toBe(true);
    expect(createShiftSchema.safeParse({ ...newShift, name: "a".repeat(51) }).success).toBe(false);
  });
  it("từ chối giờ, số giờ và mức sai", () => {
    expect(createShiftSchema.safeParse({ ...newShift, startTime: "7:30" }).success).toBe(false);
    expect(createShiftSchema.safeParse({ ...newShift, defaultHours: "25" }).success).toBe(false);
    expect(createShiftSchema.safeParse({ ...newShift, defaultRate: "0" }).success).toBe(false);
  });
  it("thiếu tên thì từ chối", () => {
    expect(createShiftSchema.safeParse({ ...newShift, name: undefined }).success).toBe(false);
  });
});

describe("shiftIdSchema", () => {
  it("chấp nhận số nguyên dương dạng chuỗi", () => {
    expect(shiftIdSchema.parse({ id: "3" })).toEqual({ id: 3 });
  });
  it.each(["0", "-1", "1.5", "abc"])("từ chối %j", (v) => {
    expect(shiftIdSchema.safeParse({ id: v }).success).toBe(false);
  });
});
