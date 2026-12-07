import type { AdjustmentItem } from "@/features/adjustments";

// Giờ chính thức và mức lương của một ca trong tháng (rate null nếu chưa có mức của ca này).
export type PayrollShiftLine = {
  shiftId: number;
  name: string;
  hours: number;
  rate: number | null;
};

export type PayrollRow = {
  userId: number;
  fullName: string;
  username: string;
  isActive: boolean;
  // Đang thử việc (hiện tại)
  isProbation: boolean;
  // Giờ chính thức theo từng ca
  shifts: PayrollShiftLine[];
  // Giờ thử việc trong tháng (gộp mọi ca) và mức thử việc của tháng (null nếu tháng chưa có)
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
  // Tổng giờ chính thức của mọi ca
  shiftHours: number;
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
  shiftId: number;
  shiftName: string;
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
