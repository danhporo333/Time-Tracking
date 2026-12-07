export type ShiftItem = {
  id: number;
  code: string;
  name: string;
  startTime: string;
  endTime: string;
  defaultHours: number;
  defaultRate: number;
  // Ca gốc (sáng, chiều): không xóa được
  isSystem: boolean;
  // false là ca đã ẩn (ngừng dùng), không chọn được khi chấm công
  isActive: boolean;
};