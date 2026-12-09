import { prisma } from "@/lib/prisma";
import type { StaffFilter } from "./types";

// Không bao giờ select passwordHash ở các hàm trả dữ liệu ra ngoài.
const STAFF_SELECT = {
  id: true,
  username: true,
  fullName: true,
  isActive: true,
  createdAt: true,
  hiredAt: true,
  defaultRate: true,
  isProbation: true,
  officialFrom: true,
} as const;

export function findStaffList(filter: StaffFilter) {
  return prisma.user.findMany({
    where: {
      role: "STAFF",
      ...(filter === "active" ? { isActive: true } : {}),
      ...(filter === "inactive" ? { isActive: false } : {}),
    },
    select: STAFF_SELECT,
    orderBy: { fullName: "asc" },
  });
}

export function findUserRole(id: number) {
  return prisma.user.findUnique({ where: { id }, select: { id: true, role: true, isProbation: true, officialFrom: true } });
}

export function insertStaff(data: {
  username: string;
  fullName: string;
  passwordHash: string;
  defaultRate: number | null;
  isProbation: boolean;
}) {
  return prisma.user.create({
    data: { ...data, role: "STAFF" },
    select: STAFF_SELECT,
  });
}

export function updateStaffById(id: number, data: { fullName: string; defaultRate: number | null; hiredAt: Date | null }) {
  return prisma.user.update({ where: { id }, data, select: STAFF_SELECT });
}

export function updateStaffPassword(id: number, passwordHash: string) {
  return prisma.user.update({ where: { id }, data: { passwordHash }, select: { id: true } });
}

export function updateStaffActive(id: number, isActive: boolean) {
  return prisma.user.update({ where: { id }, data: { isActive }, select: STAFF_SELECT });
}

// Xóa hẳn nhân viên cùng chấm công, thưởng phạt và mức lương tháng của họ.
export function deleteStaffById(id: number) {
  return prisma.$transaction([
    prisma.workEntry.deleteMany({ where: { userId: id } }),
    prisma.adjustment.deleteMany({ where: { userId: id } }),
    prisma.shiftRate.deleteMany({ where: { userId: id } }),
    prisma.user.delete({ where: { id }, select: STAFF_SELECT }),
  ]);
}

// officialFrom = null nghĩa là đưa lại về thử việc từ đầu.
export function updateStaffProbation(id: number, data: { isProbation: boolean; officialFrom: Date | null }) {
  return prisma.user.update({ where: { id }, data, select: STAFF_SELECT });
}
