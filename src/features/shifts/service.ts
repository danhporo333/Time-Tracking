import { Prisma } from "@prisma/client";
import { fail, ok, type ActionResult } from "@/lib/result";
import {
  countShiftEntries,
  createShiftRow,
  deleteShiftById,
  findAllShifts,
  findShiftById,
  setShiftActiveById,
  updateShiftById,
} from "./queries";
import type { ShiftItem } from "./types";

type ShiftRow = Awaited<ReturnType<typeof findAllShifts>>[number];
type ShiftSettings = { startTime: string; endTime: string; defaultHours: number; defaultRate: number };

function toShiftItem(row: ShiftRow): ShiftItem {
  return {
    id: row.id,
    code: row.code,
    name: row.name,
    startTime: row.startTime,
    endTime: row.endTime,
    defaultHours: Number(row.defaultHours),
    defaultRate: row.defaultRate,
    isSystem: row.isSystem,
    isActive: row.isActive,
  };
}

export async function getShifts(): Promise<ShiftItem[]> {
  return (await findAllShifts()).map(toShiftItem);
}

export async function updateShiftSettings(id: number, input: ShiftSettings): Promise<ActionResult<ShiftItem>> {
  if (!(await findShiftById(id))) return fail("COMMON_001", "Không tìm thấy ca");
  return ok(toShiftItem(await updateShiftById(id, input)));
}

export async function createShift(input: ShiftSettings & { name: string }): Promise<ActionResult<ShiftItem>> {
  return ok(toShiftItem(await createShiftRow(input)));
}

// Ca gốc không xóa được. Ca đã có chấm công cũng không xóa (mất lịch sử lương), chỉ ẩn được.
export async function deleteShift(id: number): Promise<ActionResult<{ id: number }>> {
  const shift = await findShiftById(id);
  if (!shift) return fail("COMMON_001", "Không tìm thấy ca");
  if (shift.isSystem) return fail("SHIFT_002", "Ca gốc (ca sáng, ca chiều) không xóa được");
  const hasAttendance = () =>
    fail("SHIFT_003", "Ca này đã có chấm công nên không xóa được. Hãy ẩn ca để ngừng dùng");
  if ((await countShiftEntries(id)) > 0) return hasAttendance();
  try {
    await deleteShiftById(id);
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === "P2003") return hasAttendance();
      if (error.code === "P2025") return fail("COMMON_001", "Không tìm thấy ca");
    }
    throw error;
  }
  return ok({ id });
}

export async function setShiftActive(id: number, isActive: boolean): Promise<ActionResult<ShiftItem>> {
  if (!(await findShiftById(id))) return fail("COMMON_001", "Không tìm thấy ca");
  return ok(toShiftItem(await setShiftActiveById(id, isActive)));
}
