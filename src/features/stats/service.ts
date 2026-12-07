import { getPenaltyBreakdown } from "@/features/adjustments";
import { getMonthHours, getMonthOffDays } from "@/features/attendance";
import { getShifts } from "@/features/shifts";
import { findStaffForStats } from "./queries";
import type { MonthStats } from "./types";
import { buildMonthStats } from "./utils";

// Không kiểm quyền ở đây: trang của chủ quán gọi requireOwner().
export async function getMonthStats(month: string): Promise<MonthStats> {
  const [offDays, penalties, hours, shifts] = await Promise.all([
    getMonthOffDays(month),
    getPenaltyBreakdown(month),
    getMonthHours(month),
    getShifts(),
  ]);
  const withData = [...new Set([...offDays, ...penalties, ...hours].map((row) => row.userId))];
  const staff = await findStaffForStats(withData);
  return buildMonthStats(month, staff, offDays, penalties, hours, shifts);
}
