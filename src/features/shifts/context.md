# shifts

Cài đặt các ca làm (tên, giờ, số giờ và mức mặc định). Bảng: shifts. Xem DATABASE..md.

- Trang `/admin/shifts`: nút “+ Thêm ca mới” phía trên danh sách mở form tạo ca trong hộp thoại phủ lên trang. Mỗi ca có form sửa giờ và mức mặc định, nút Ẩn/Dùng lại ca và Xóa ca.
- Lưu ca mới thành công thì hộp thoại tự đóng và hiện thông báo “Đã lưu ca thành công”. Nếu lưu lỗi, hộp thoại vẫn mở và hiện lỗi trong form.
- Hai ca gốc (MORNING, AFTERNOON, `isSystem`) không xóa được. Không sửa tên và mã ca đã tạo.
- `getShifts` (đọc, mọi người dùng đã đăng nhập; trang tự gọi `requireOwner`), `updateShift`, `createShift`, `deleteShift`, `setShiftActive` (Action, chỉ chủ quán). Dữ liệu sai trả `SHIFT_001`, xóa ca gốc `SHIFT_002`, xóa ca đã có chấm công `SHIFT_003`.
- Xóa ca chỉ cho ca chưa có chấm công (kèm mức lương theo tháng của ca đó). Ca đã có dữ liệu thì Ẩn: không chọn được khi tạo lượt chấm công và không hiện ở màn hình mức lương. Lượt chấm đã có vẫn sửa được, bảng lương và thống kê vẫn đọc lịch sử.
- Ô giờ tự định dạng bốn chữ số thành HH:MM (ví dụ nhập 0730 thành 07:30). Số giờ lớn hơn 0 và không quá 24, nhận cả dấu phẩy ("8,5"). Mức là số nguyên dương.
- Mức mặc định chỉ dùng khi feature `rates` tạo mức lương cho ca chưa có mức. Đổi ở đây không đổi các tháng đã có.
- Ca kết thúc sau nửa đêm (ví dụ chiều 16:00 đến 02:00) vẫn tính vào ngày bắt đầu ca; `end_time` chỉ để hiển thị.
