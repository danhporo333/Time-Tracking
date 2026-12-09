import bcrypt from "bcryptjs";
import { Prisma } from "@prisma/client";
import { fail, ok, type ActionResult } from "@/lib/result";
import {
  findStaffList,
  deleteStaffById,
  findUserRole,
  insertStaff,
  updateStaffActive,
  updateStaffById,
  updateStaffPassword,
  updateStaffProbation,
} from "./queries";
import { dateToDb, todayVN } from "@/shared/utils/date";
import type { StaffFilter, StaffItem } from "./types";

const NOT_FOUND = () => fail("STAFF_002", "Không tìm thấy nhân viên");

export function listStaff(filter: StaffFilter = "all"): Promise<StaffItem[]> {
  return findStaffList(filter);
}

// Chỉ thao tác trên tài khoản nhân viên. Tài khoản chủ quán coi như không tồn tại.
async function findStaffId(id: number): Promise<boolean> {
  const user = await findUserRole(id);
  return user !== null && user.role === "STAFF";
}

export async function createStaffAccount(input: {
  username: string;
  fullName: string;
  password: string;
  defaultRate: number | null;
  isProbation: boolean;
}): Promise<ActionResult<StaffItem>> {
  try {
    const created = await insertStaff({
      username: input.username,
      fullName: input.fullName,
      defaultRate: input.defaultRate,
      isProbation: input.isProbation,
      passwordHash: await bcrypt.hash(input.password, 10),
    });
    return ok(created);
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
      return fail("STAFF_001", "Tên đăng nhập đã tồn tại");
    }
    throw e;
  }
}

export async function updateStaffAccount(
  id: number,
  input: { fullName: string; defaultRate: number | null; hiredAt: Date | null },
): Promise<ActionResult<StaffItem>> {
  if (!(await findStaffId(id))) return NOT_FOUND();
  return ok(await updateStaffById(id, input));
}

export async function resetStaffPassword(
  id: number,
  newPassword: string,
): Promise<ActionResult<{ reset: true }>> {
  if (!(await findStaffId(id))) return NOT_FOUND();
  await updateStaffPassword(id, await bcrypt.hash(newPassword, 10));
  return ok({ reset: true });
}

export async function deleteStaffAccount(id: number): Promise<ActionResult<StaffItem>> {
  if (!(await findStaffId(id))) return NOT_FOUND();
  const [, , , deleted] = await deleteStaffById(id);
  return ok(deleted);
}

export async function changeStaffActive(
  id: number,
  isActive: boolean,
): Promise<ActionResult<StaffItem>> {
  const user = await findUserRole(id);
  if (!user) return NOT_FOUND();
  if (user.role === "OWNER") return fail("STAFF_003", "Không thể khóa tài khoản chủ quán");
  return ok(await updateStaffActive(id, isActive));
}

// Lên chính thức từ hôm nay (giờ Việt Nam). Giờ làm trước hôm nay vẫn tính mức thử việc.
export async function promoteStaffAccount(id: number, now: Date = new Date()): Promise<ActionResult<StaffItem>> {
  const user = await findUserRole(id);
  if (!user || user.role !== "STAFF") return NOT_FOUND();
  if (!user.isProbation) return fail("STAFF_004", "Nhân viên đã là chính thức");
  return ok(await updateStaffProbation(id, { isProbation: false, officialFrom: dateToDb(todayVN(now)) }));
}

// Sửa khi bấm nhầm: đưa lại về thử việc, mọi giờ làm tính mức thử việc.
// Chỉ cho người đã lên chính thức trên hệ thống (có officialFrom), để không tính lại lương cũ của nhân viên cũ.
export async function revertStaffProbation(id: number): Promise<ActionResult<StaffItem>> {
  const user = await findUserRole(id);
  if (!user || user.role !== "STAFF") return NOT_FOUND();
  if (user.isProbation || user.officialFrom === null) {
    return fail("STAFF_005", "Chỉ đưa lại về thử việc được với nhân viên đã bấm lên chính thức");
  }
  return ok(await updateStaffProbation(id, { isProbation: true, officialFrom: null }));
}
