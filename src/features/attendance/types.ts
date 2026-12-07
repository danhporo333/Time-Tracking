export type ShiftEntry = { hours: number; note: string | null };

export type DayEntryRow = {
  userId: number;
  fullName: string;
  username: string;
  off: boolean;
  // Ca đã chấm trong ngày, theo mã ca (shiftId)
  shifts: Record<number, ShiftEntry>;
};

export type DayShift = { id: number; name: string; defaultHours: number; isActive: boolean };

export type DayView = {
  date: string;
  // Các ca có thể chấm: ca đang dùng, và ca đã ẩn nhưng ngày này đã có người chấm
  shifts: DayShift[];
  // Tên ngày lễ nếu ngày này được đánh dấu lễ (lương ca nhân đôi), null nếu không
  holiday: string | null;
  rows: DayEntryRow[];
};

export type ShiftInput = { hours: number; note?: string };

export type DayEntryInput = {
  userId: number;
  off: boolean;
  shifts: ({ shiftId: number } & ShiftInput)[];
};

// Tổng giờ của một nhân viên trong tháng, không tính ngày Off. Khóa của các Record là mã ca (shiftId).
// shiftHolidayHours là phần giờ rơi vào ngày lễ (đã nằm trong shiftHours), để tính thêm một lần.
// Giờ thử việc (probationHours, gộp mọi ca) KHÔNG nằm trong shiftHours.
// probationHolidayHours là phần giờ thử việc rơi vào ngày lễ (đã nằm trong probationHours).
export type MonthHours = {
  userId: number;
  shiftHours: Record<number, number>;
  shiftHolidayHours: Record<number, number>;
  probationHours: number;
  probationHolidayHours: number;
};

// Mốc thử việc của một nhân viên: "all" là đang thử việc (mọi giờ là giờ thử việc),
// "YYYY-MM-DD" là ngày lên chính thức (giờ của ngày trước đó là giờ thử việc).
export type ProbationCutoff = "all" | string;

// Một dòng chấm công của một ngày (ca hoặc Off).
export type DayRecord = {
  date: string;
  off: boolean;
  shiftId: number | null;
  shiftName: string | null;
  hours: number;
  note: string | null;
  // Tên ngày lễ của ngày này, null nếu không phải ngày lễ
  holiday: string | null;
};

// Các ngày Off của một nhân viên trong tháng, tăng dần theo ngày.
export type OffDays = { userId: number; dates: string[] };
