import { prisma } from "@/lib/prisma";

export function findActiveStaff() {
  return prisma.user.findMany({
    where: { role: "STAFF", isActive: true },
    select: { id: true, username: true, fullName: true, defaultRate: true, isProbation: true },
    orderBy: { fullName: "asc" },
  });
}

export function findRatesByMonth(month: string) {
  return prisma.shiftRate.findMany({
    where: { month },
    select: { userId: true, shiftId: true, rate: true },
  });
}

// Các ca đang dùng (chưa ẩn), theo thứ tự hiển thị.
export function findActiveShifts() {
  return prisma.shift.findMany({
    where: { isActive: true },
    select: { id: true, name: true, defaultRate: true, isSystem: true },
    orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
  });
}

// skipDuplicates: chạy lại hoặc chạy song song không ghi đè dòng đã có.
export function insertRates(rows: { userId: number; month: string; shiftId: number; rate: number }[]) {
  return prisma.shiftRate.createMany({ data: rows, skipDuplicates: true });
}

export function updateRates(month: string, rows: { userId: number; shiftId: number; rate: number }[]) {
  return prisma.$transaction(
    rows.map((r) =>
      prisma.shiftRate.update({
        where: { userId_month_shiftId: { userId: r.userId, month, shiftId: r.shiftId } },
        data: { rate: r.rate },
      }),
    ),
  );
}
export function findMonthSetting(month: string) {
  return prisma.monthSetting.findUnique({ where: { month }, select: { month: true, probationRate: true } });
}

// skipDuplicates: không ghi đè mức thử việc đã có của tháng.
export function insertMonthSetting(month: string, probationRate: number) {
  return prisma.monthSetting.createMany({ data: [{ month, probationRate }], skipDuplicates: true });
}

export function updateMonthSetting(month: string, probationRate: number) {
  return prisma.monthSetting.update({ where: { month }, data: { probationRate } });
}
