export type ShiftEntry = { hours: number; note: string | null };

export type DayEntryRow = {
  userId: number;
  fullName: string;
  username: string;
  off: boolean;
  morning: ShiftEntry | null;
  afternoon: ShiftEntry | null;
};

export type DayView = {
  date: string;
  defaultHours: { morning: number; afternoon: number };
  // Tên ngày lễ nếu ngày này được đánh dấu lễ (lương ca nhân đôi), null nếu không
  holiday: string | null;
  rows: DayEntryRow[];
};

export type ShiftInput = { hours: number; note?: string };

export type DayEntryInput = {
  userId: number;
  off: boolean;
  morning?: ShiftInput;
  afternoon?: ShiftInput;
};

// Tổng giờ của một nhân viên trong tháng, không tính ngày Off.
// holidayHours là phần giờ rơi vào ngày lễ (đã nằm trong morningHours/afternoonHours), để tính thêm một lần.
// Giờ thử việc (probationHours, gộp hai ca) KHÔNG nằm trong morningHours/afternoonHours.
// probationHolidayHours là phần giờ thử việc rơi vào ngày lễ (đã nằm trong probationHours).
export type MonthHours = {
  userId: number;
  morningHours: number;
  afternoonHours: number;
  morningHolidayHours: number;
  afternoonHolidayHours: number;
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
  shift: "MORNING" | "AFTERNOON" | null;
  hours: number;
  note: string | null;
  // Tên ngày lễ của ngày này, null nếu không phải ngày lễ
  holiday: string | null;
};

// Các ngày Off của một nhân viên trong tháng, tăng dần theo ngày.
export type OffDays = { userId: number; dates: string[] };
