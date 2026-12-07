import { randomBytes } from "node:crypto";
import { prisma } from "@/lib/prisma";

export function findAllShifts() {
  return prisma.shift.findMany({ orderBy: [{ sortOrder: "asc" }, { id: "asc" }] });
}

export function findShiftById(id: number) {
  return prisma.shift.findUnique({ where: { id }, select: { id: true, isSystem: true } });
}

type ShiftSettings = { startTime: string; endTime: string; defaultHours: number; defaultRate: number };

export function updateShiftById(id: number, data: ShiftSettings) {
  return prisma.shift.update({ where: { id }, data });
}

export async function createShiftRow(data: ShiftSettings & { name: string }) {
  const last = await prisma.shift.aggregate({ _max: { sortOrder: true } });
  const code = `S${randomBytes(12).toString("hex").toUpperCase()}`;
  return prisma.shift.create({
    data: { ...data, code, isSystem: false, isActive: true, sortOrder: (last._max.sortOrder ?? 0) + 1 },
  });
}

export function countShiftEntries(shiftId: number) {
  return prisma.workEntry.count({ where: { shiftId } });
}

// Xóa ca cùng mức lương theo tháng của ca đó (ca chưa có chấm công).
export function deleteShiftById(id: number) {
  return prisma.$transaction([
    prisma.shiftRate.deleteMany({ where: { shiftId: id } }),
    prisma.shift.delete({ where: { id } }),
  ]);
}

export function setShiftActiveById(id: number, isActive: boolean) {
  return prisma.shift.update({ where: { id }, data: { isActive } });
}
