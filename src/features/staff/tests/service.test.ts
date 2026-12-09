import bcrypt from "bcryptjs";
import { Prisma } from "@prisma/client";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../queries", () => ({
  findStaffList: vi.fn(),
  findUserRole: vi.fn(),
  insertStaff: vi.fn(),
  updateStaffById: vi.fn(),
  updateStaffPassword: vi.fn(),
  updateStaffActive: vi.fn(),
  updateStaffProbation: vi.fn(),
}));

import * as queries from "../queries";
import {
  changeStaffActive,
  createStaffAccount,
  promoteStaffAccount,
  resetStaffPassword,
  revertStaffProbation,
  updateStaffAccount,
} from "../service";

const item = {
  id: 2,
  username: "hoang",
  fullName: "Hoàng",
  isActive: true,
  defaultRate: 27000,
  isProbation: false,
  officialFrom: null,
  createdAt: new Date("2026-12-09T00:00:00.000Z"),
  hiredAt: null,
};

function errorCode(r: { success: boolean; error?: { code: string } }) {
  return r.success ? null : r.error?.code;
}

beforeEach(() => vi.clearAllMocks());

describe("createStaffAccount", () => {
  it("băm mật khẩu trước khi lưu", async () => {
    vi.mocked(queries.insertStaff).mockResolvedValue(item);
    const r = await createStaffAccount({ username: "hoang", fullName: "Hoàng", password: "mk1234", defaultRate: 27000, isProbation: false });
    expect(r.success).toBe(true);
    const saved = vi.mocked(queries.insertStaff).mock.calls[0][0];
    expect(saved.passwordHash).not.toBe("mk1234");
    expect(await bcrypt.compare("mk1234", saved.passwordHash)).toBe(true);
  });
  it("trùng tên đăng nhập trả STAFF_001", async () => {
    const err = new Prisma.PrismaClientKnownRequestError("dup", { code: "P2002", clientVersion: "6" });
    vi.mocked(queries.insertStaff).mockRejectedValue(err);
    const r = await createStaffAccount({ username: "hoang", fullName: "H", password: "mk1234", defaultRate: null, isProbation: false });
    expect(errorCode(r)).toBe("STAFF_001");
  });
});

describe("updateStaffAccount và resetStaffPassword", () => {
  it("không tìm thấy trả STAFF_002", async () => {
    vi.mocked(queries.findUserRole).mockResolvedValue(null);
    expect(errorCode(await updateStaffAccount(9, { fullName: "A", defaultRate: null, hiredAt: item.hiredAt }))).toBe("STAFF_002");
    expect(errorCode(await resetStaffPassword(9, "mk1234"))).toBe("STAFF_002");
  });
  it("tài khoản chủ quán coi như không tồn tại, không ghi DB", async () => {
    vi.mocked(queries.findUserRole).mockResolvedValue({ id: 1, role: "OWNER", isProbation: false, officialFrom: null });
    expect(errorCode(await resetStaffPassword(1, "mk1234"))).toBe("STAFF_002");
    expect(queries.updateStaffPassword).not.toHaveBeenCalled();
    expect(queries.updateStaffById).not.toHaveBeenCalled();
  });
  it("đặt lại mật khẩu lưu hash mới", async () => {
    vi.mocked(queries.findUserRole).mockResolvedValue({ id: 2, role: "STAFF", isProbation: false, officialFrom: null });
    vi.mocked(queries.updateStaffPassword).mockResolvedValue({ id: 2 });
    expect((await resetStaffPassword(2, "mkmoi123")).success).toBe(true);
    const hash = vi.mocked(queries.updateStaffPassword).mock.calls[0][1];
    expect(await bcrypt.compare("mkmoi123", hash)).toBe(true);
  });
});

describe("changeStaffActive", () => {
  it("không khóa được chủ quán: STAFF_003", async () => {
    vi.mocked(queries.findUserRole).mockResolvedValue({ id: 1, role: "OWNER", isProbation: false, officialFrom: null });
    expect(errorCode(await changeStaffActive(1, false))).toBe("STAFF_003");
    expect(queries.updateStaffActive).not.toHaveBeenCalled();
  });
  it("không tìm thấy: STAFF_002", async () => {
    vi.mocked(queries.findUserRole).mockResolvedValue(null);
    expect(errorCode(await changeStaffActive(9, false))).toBe("STAFF_002");
  });
  it("cho nghỉ việc nhân viên", async () => {
    vi.mocked(queries.findUserRole).mockResolvedValue({ id: 2, role: "STAFF", isProbation: false, officialFrom: null });
    vi.mocked(queries.updateStaffActive).mockResolvedValue({ ...item, isActive: false });
    expect((await changeStaffActive(2, false)).success).toBe(true);
    expect(queries.updateStaffActive).toHaveBeenCalledWith(2, false);
  });
});

describe("lên chính thức và đưa lại về thử việc", () => {
  const staffRole = (isProbation: boolean, officialFrom: Date | null = null) => ({
    id: 2,
    role: "STAFF" as const,
    isProbation,
    officialFrom,
  });
  beforeEach(() => {
    vi.mocked(queries.updateStaffProbation).mockResolvedValue(item);
  });

  it("lên chính thức từ hôm nay theo giờ Việt Nam", async () => {
    vi.mocked(queries.findUserRole).mockResolvedValue(staffRole(true));
    // 14/11 20:00 UTC = 15/11 03:00 giờ Việt Nam
    const r = await promoteStaffAccount(2, new Date("2026-11-14T20:00:00Z"));
    expect(r.success).toBe(true);
    expect(queries.updateStaffProbation).toHaveBeenCalledWith(2, {
      isProbation: false,
      officialFrom: new Date("2026-11-15T00:00:00.000Z"),
    });
  });

  it("đã chính thức thì trả STAFF_004", async () => {
    vi.mocked(queries.findUserRole).mockResolvedValue(staffRole(false));
    expect(errorCode(await promoteStaffAccount(2))).toBe("STAFF_004");
    expect(queries.updateStaffProbation).not.toHaveBeenCalled();
  });

  it("không thấy hoặc là chủ quán trả STAFF_002", async () => {
    vi.mocked(queries.findUserRole).mockResolvedValue(null);
    expect(errorCode(await promoteStaffAccount(9))).toBe("STAFF_002");
    vi.mocked(queries.findUserRole).mockResolvedValue({ id: 1, role: "OWNER", isProbation: false, officialFrom: null });
    expect(errorCode(await revertStaffProbation(1))).toBe("STAFF_002");
  });

  it("đưa lại về thử việc: xóa ngày lên chính thức", async () => {
    vi.mocked(queries.findUserRole).mockResolvedValue(staffRole(false, new Date("2026-11-15T00:00:00.000Z")));
    expect((await revertStaffProbation(2)).success).toBe(true);
    expect(queries.updateStaffProbation).toHaveBeenCalledWith(2, { isProbation: true, officialFrom: null });
  });

  it("nhân viên cũ chưa từng bấm lên chính thức không đưa về thử việc được (STAFF_005)", async () => {
    vi.mocked(queries.findUserRole).mockResolvedValue(staffRole(false, null));
    expect(errorCode(await revertStaffProbation(2))).toBe("STAFF_005");
    vi.mocked(queries.findUserRole).mockResolvedValue(staffRole(true));
    expect(errorCode(await revertStaffProbation(2))).toBe("STAFF_005");
    expect(queries.updateStaffProbation).not.toHaveBeenCalled();
  });
});
