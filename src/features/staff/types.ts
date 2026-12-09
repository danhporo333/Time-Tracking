export type StaffItem = {
  id: number;
  username: string;
  fullName: string;
  isActive: boolean;
  // Thời điểm tạo tài khoản trong database
  createdAt: Date;
  hiredAt: Date | null;
  defaultRate: number | null;
  // Đang thử việc
  isProbation: boolean;
  // Ngày lên chính thức (cột DATE), null nếu chưa từng lên chính thức hoặc là nhân viên cũ
  officialFrom: Date | null;
};

export type StaffFilter = "all" | "active" | "inactive";
