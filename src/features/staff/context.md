# staff

Quản lý nhân viên: tạo, sửa tên và lương mặc định, đặt lại mật khẩu, cho nghỉ việc. Bảng: users. Xem SPEC.md mục 7 (chủ quán).

- Trang `/admin/staff`: ngày vào làm lưu tùy chọn ở `users.hired_at`, độc lập với thời điểm tạo tài khoản `created_at`. Chủ quán chỉnh ngày này trong form sửa. Khi chưa nhập, giao diện hiện ngày tạo tài khoản để tham khảo. Mỗi người bấm mở ra sửa, đặt lại mật khẩu, nghỉ việc/kích hoạt lại. Nút "+ Thêm nhân viên" mở form tạo (`AddStaffPanel`), tạo xong form tự đóng.
- `actions.ts`: `createStaff`, `updateStaff`, `resetPassword`, `setStaffActive`. Mỗi action gọi `requireOwner()` trước. Lỗi lương mặc định trả `RATE_001`, lỗi dữ liệu khác `COMMON_001`.
- `service.ts`: `listStaff` (chỉ role STAFF, không trả `passwordHash`), `createStaffAccount` (trùng tên: `STAFF_001`), `updateStaffAccount`, `resetStaffPassword` (không thấy: `STAFF_002`), `changeStaffActive` (chủ quán: `STAFF_003`).
- Tài khoản chủ quán không hiện trong danh sách và không sửa, đặt lại mật khẩu được ở đây (chủ quán tự đổi ở `/change-password`).
- `users.default_rate` (cột tùy chọn) dùng để khởi tạo mức cho hai ca gốc khi nhân viên chưa có mức tháng trước. Đổi nó không đổi các tháng đã có.
- Tên đăng nhập: 3-50 ký tự, chữ thường, số, `. _ -`. Mật khẩu 6-72 ký tự. Ô mật khẩu ở form tạo và đặt lại hiện chữ thường để chủ quán đọc cho nhân viên.
- Thử việc: cột `users.is_probation`, `users.official_from`. Form tạo có ô "Thử việc" tích sẵn (`isProbation`). Thẻ nhân viên hiện nhãn "Thử việc" hoặc "Chính thức từ dd/mm".
- `promoteStaff` (Action): `is_probation = false`, `official_from = hôm nay` giờ Việt Nam (`promoteStaffAccount`). Đã chính thức: `STAFF_004`.
- `revertProbation` (Action) sửa khi bấm nhầm: `is_probation = true`, `official_from = null`. Chỉ cho người có `official_from` (đã bấm lên chính thức trên hệ thống), nếu không trả `STAFF_005`, để không tính lại lương cũ của nhân viên cũ thành lương thử việc.
- `ProbationForm` (hỏi xác nhận bằng `window.confirm`) chỉ hiện với nhân viên đang làm và đang thử việc hoặc đã có `official_from`.
