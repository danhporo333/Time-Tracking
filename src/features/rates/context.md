# rates

Mức lương từng người từng tháng, tự chép từ tháng trước. Bảng: shift_rates, shifts, users. Xem SPEC.md mục 2.

- Trang `/admin/rates?month=YYYY-MM` (mặc định tháng hiện tại theo giờ Việt Nam): chọn tháng bằng `MonthPicker`, mỗi nhân viên đang làm một thẻ với một ô cho mỗi ca đang dùng.
- Hàm đọc `getMonthlyRates(month)`: danh sách ca đang dùng và mức hiện có của nhân viên theo `shiftId`.
- `ensureMonthRates` (Action): tạo dòng còn thiếu theo từng ca. Ưu tiên mức của cùng ca ở tháng trước. Với ca gốc của người chưa có mức tháng trước, dùng `users.default_rate` nếu có. Các trường hợp còn lại dùng `shifts.default_rate`. Không ghi đè dòng đã có, chạy lại nhiều lần cho cùng kết quả (`createMany` với `skipDuplicates`). Logic chọn mức là hàm thuần `resolveInitialRate` trong `utils.ts`.
- Tự động cho tháng hiện tại: `autoEnsureMonthRates(month)` gọi `ensureMonthRatesFor` khi chủ quán mở Chấm công, Mức lương, Bảng lương (cả trang chi tiết) của tháng hiện tại theo giờ Việt Nam. Nhờ đó không phải bấm nút mỗi đầu tháng, và nhân viên mới thêm giữa tháng tự có mức. Các tháng khác (đã qua hoặc chưa tới) không tự tạo, chủ quán bấm "Tạo mức lương tháng này" hoặc "Tạo mức còn thiếu" để tránh sinh mức lương lịch sử âm thầm. Trang `/me` của nhân viên không kích hoạt việc ghi này.
- `saveMonthlyRates` (Action): lưu mức của các người có dòng trong tháng. Mức phải là số nguyên dương (`RATE_001`), người chưa có dòng của tháng trả `RATE_002`. Ghi trong một giao dịch.
- Chỉ nhân viên đang làm (`is_active`) được tạo dòng mới. Dòng của người đã nghỉ giữ nguyên để tính lương cũ.
- Mức lương chỉ đổi theo tháng, không đổi giữa tháng.
- Mức thử việc (bảng `month_settings`, một dòng mỗi tháng, dùng chung cả quán và mọi ca): `ensureMonthRatesFor` tạo luôn dòng này nếu thiếu, chép tháng trước, không có thì `PROBATION_DEFAULT_RATE` = 22.000 (`resolveProbationRate` trong `utils.ts`). Không ghi đè. Hàm đọc `getProbationRate(month)` (null nếu tháng chưa có), Action `saveProbationRate` (`RATE_001` mức sai, `RATE_002` tháng chưa có dòng). Trang Mức lương có thẻ `ProbationRateForm` ở đầu; nút tạo mức hiện cả khi chỉ thiếu mức thử việc.
- `RateRow.isProbation`: thẻ nhân viên thử việc có nhãn "Thử việc". Mức theo ca của họ là mức chính thức, chỉ dùng từ ngày lên chính thức.
