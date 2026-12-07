type InitialRateInput = {
  // Mức của chính ca này ở tháng trước, undefined nếu không có
  previous: number | undefined;
  // Nhân viên đã có mức lương tháng trước (bất kỳ ca nào)
  hadPreviousMonth: boolean;
  userDefaultRate: number | null;
  shiftDefaultRate: number;
};

// Thứ tự: mức tháng trước của ca này; nhân viên chưa có tháng trước thì lấy lương mặc định mọi ca của nhân viên;
// còn lại (ví dụ ca mới thêm) lấy mức mặc định của ca.
export function resolveInitialRate({
  previous,
  hadPreviousMonth,
  userDefaultRate,
  shiftDefaultRate,
}: InitialRateInput): number {
  if (previous !== undefined) return previous;
  if (!hadPreviousMonth && userDefaultRate !== null) return userDefaultRate;
  return shiftDefaultRate;
}

// Mức thử việc khi chưa có tháng nào để chép (đ/giờ, mọi ca).
export const PROBATION_DEFAULT_RATE = 22000;

export function resolveProbationRate(previous: number | null): number {
  return previous ?? PROBATION_DEFAULT_RATE;
}