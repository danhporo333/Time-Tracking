// Mức lương (đ/giờ) theo mã ca (shiftId). Chỉ có khóa với ca đã có mức.
export type ShiftRates = Record<number, number>;

export type RateShift = { id: number; name: string };

export type RateRow = {
  userId: number;
  fullName: string;
  username: string;
  // Đang thử việc: lương tính theo mức thử việc của tháng, mức các ca là mức chính thức dùng sau này
  isProbation: boolean;
  // Thiếu khóa của ca nào nghĩa là nhân viên chưa có mức của ca đó trong tháng này
  rates: ShiftRates;
};

export type MonthlyRates = { shifts: RateShift[]; rows: RateRow[] };