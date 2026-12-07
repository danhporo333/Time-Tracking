type ShiftPayInput = {
  hours: number;
  // Phần giờ đã nằm trong hours nhưng rơi vào ngày lễ, được tính thêm một lần (×2)
  holidayHours: number;
  rate: number;
};

type PayInput = {
  shifts: ShiftPayInput[];
  // Giờ thử việc (gộp mọi ca, không nằm trong hours của từng ca) và phần rơi vào ngày lễ
  probationHours?: number;
  probationHolidayHours?: number;
  probationRate?: number;
  bonus: number;
  penalty: number;
  meal: number;
};

// Công thức lương tháng (DATABASE..md). Làm tròn một lần ở cuối, tiền là số nguyên đồng.
//   shiftPay = round(tổng theo từng ca (giờ + giờ ngày lễ) × mức của ca
//                    + (giờ thử việc + giờ thử việc ngày lễ) × mức thử việc)
//   netPay   = shiftPay + thưởng − phạt − tiền ăn uống
// Ngày lễ chỉ nhân đôi lương ca, không ảnh hưởng thưởng, phạt, ăn uống.
export function calculatePay(input: PayInput): { shiftPay: number; netPay: number } {
  const shiftPay = Math.round(
    input.shifts.reduce((sum, s) => sum + (s.hours + s.holidayHours) * s.rate, 0) +
      ((input.probationHours ?? 0) + (input.probationHolidayHours ?? 0)) * (input.probationRate ?? 0),
  );
  return { shiftPay, netPay: shiftPay + input.bonus - input.penalty - input.meal };
}
// Tiền của một ca trong một ngày, chỉ để hiển thị chi tiết. Ngày lễ nhân đôi (HOLIDAY_MULTIPLIER).
// Tổng tháng tính bằng calculatePay trên tổng giờ nên có thể lệch vài đồng so với tổng các dòng ngày nếu mức lương không tròn trăm.
export const HOLIDAY_MULTIPLIER = 2;

export function calculateShiftPay(hours: number, rate: number, isHoliday = false): number {
  return Math.round(hours * rate * (isHoliday ? HOLIDAY_MULTIPLIER : 1));
}

// Mốc thử việc của một nhân viên cho attendance.getMonthHours:
// đang thử việc là "all", đã lên chính thức trên hệ thống là ngày lên chính thức, nhân viên cũ là undefined.
export function probationCutoffOf(staff: { isProbation: boolean; officialFrom: Date | null }): string | undefined {
  if (staff.isProbation) return "all";
  return staff.officialFrom ? staff.officialFrom.toISOString().slice(0, 10) : undefined;
}

// Ngày này có tính mức thử việc không (cùng quy tắc với probationCutoffOf).
export function isProbationDay(cutoff: string | undefined, date: string): boolean {
  if (cutoff === undefined) return false;
  return cutoff === "all" || date < cutoff;
}
