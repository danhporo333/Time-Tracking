import type { AdjustmentItem } from "@/features/adjustments";

export type PayrollRow = {
  userId: number;
  fullName: string;
  username: string;
  isActive: boolean;
  // Đang thử việc (hiện tại)
  isProbation: boolean;
  // Giờ chính thức
  morningHours: number;
  afternoonHours: number;
  morningRate: number | null;
  afternoonRate: number | null;
  // Giờ thử việc trong tháng (gộp hai ca) và mức thử việc của tháng (null nếu tháng chưa có)
  probationHours: number;
  probationRate: number | null;
  bonus: number;
  penalty: number;
  // Tiền ăn uống tại quán, trừ vào lương
  meal: number;
  // null khi có giờ làm nhưng chưa có mức lương (hoặc mức thử việc) của tháng (RATE_002)
  shiftPay: number | null;
  netPay: number | null;
  missingRate: boolean;
};

export type PayrollTotals = {
  morningHours: number;
  afternoonHours: number;
  probationHours: number;
  shiftPay: number;
  bonus: number;
  penalty: number;
  meal: number;
  netPay: number;
};

export type MonthlyPayroll = {
  month: string;
  rows: PayrollRow[];
  totals: PayrollTotals;
  missingRateCount: number;
};

export type DayShiftDetail = {
  shift: "MORNING" | "AFTERNOON";
  hours: number;
  pay: number | null;
  note: string | null;
};

export type DayDetail = {
  date: string;
  off: boolean;
  // Tên ngày lễ nếu ngày này được nhân đôi, null nếu không
  holiday: string | null;
  // Ngày này tính mức thử việc
  probation: boolean;
  entries: DayShiftDetail[];
  pay: number | null;
};

export type StaffMonthDetail = {
  summary: PayrollRow;
  days: DayDetail[];
  adjustments: AdjustmentItem[];
};
