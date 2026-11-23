import { prisma } from "@/lib/prisma";
import { monthRange } from "@/shared/utils/month";

const SELECT = {
  id: true,
  username: true,
  fullName: true,
  isActive: true,
  isProbation: true,
  officialFrom: true,
} as const;

// Nhân viên đang làm, cộng thêm người đã nghỉ nhưng có dữ liệu trong tháng (extraIds).
export function findStaffForPayroll(extraIds: number[]) {
  return prisma.user.findMany({
    where: { role: "STAFF", OR: [{ isActive: true }, { id: { in: extraIds } }] },
    select: SELECT,
    orderBy: { fullName: "asc" },
  });
}

export function findStaffById(id: number) {
  return prisma.user.findFirst({ where: { id, role: "STAFF" }, select: SELECT });
}

// Người có thể có giờ thử việc trong tháng: đang thử việc, hoặc lên chính thức sau ngày đầu tháng.
// Gồm cả người đã nghỉ việc, để bảng lương tháng cũ vẫn đúng.
export function findProbationStaff(month: string) {
  const { start } = monthRange(month);
  return prisma.user.findMany({
    where: { role: "STAFF", OR: [{ isProbation: true }, { officialFrom: { gt: start } }] },
    select: { id: true, isProbation: true, officialFrom: true },
  });
}
