export type RateRow = {
  userId: number;
  fullName: string;
  username: string;
  // Đang thử việc: lương tính theo mức thử việc của tháng, mức hai ca là mức chính thức dùng sau này
  isProbation: boolean;
  // null khi nhân viên chưa có dòng lương của tháng này
  morningRate: number | null;
  afternoonRate: number | null;
};

export type RatePair = { morningRate: number; afternoonRate: number };
