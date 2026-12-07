-- Chuyển DB cũ (hai ca cố định) sang thiết kế ca động. KHÔNG cần chạy trên DB mới trống.
-- Hãy BACKUP database trước. Thứ tự trên DB đã có dữ liệu:
--   1) Tạm dừng ghi dữ liệu, chạy file này một lần.
--   2) Xác nhận có hai mã ca gốc và expected_rows = matched_rows.
--   3) Xem diff và chạy npx prisma db push. Chỉ xác nhận xóa monthly_rates sau khi đối soát.
-- Script giữ monthly_rates để đối soát trước khi Prisma xóa bảng.

ALTER TABLE shifts ADD COLUMN is_system BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE shifts ADD COLUMN is_active BOOLEAN NOT NULL DEFAULT TRUE;
ALTER TABLE shifts ADD COLUMN sort_order INT NOT NULL DEFAULT 0;

UPDATE shifts SET is_system = TRUE, sort_order = 1 WHERE code = 'MORNING';
UPDATE shifts SET is_system = TRUE, sort_order = 2 WHERE code = 'AFTERNOON';

CREATE TABLE IF NOT EXISTS shift_rates (
  id INT NOT NULL AUTO_INCREMENT,
  user_id INT NOT NULL,
  month CHAR(7) NOT NULL,
  shift_id INT NOT NULL,
  rate INT NOT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY shift_rates_user_id_month_shift_id_key (user_id, month, shift_id),
  KEY shift_rates_month_idx (month),
  CONSTRAINT shift_rates_user_id_fkey FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT shift_rates_shift_id_fkey FOREIGN KEY (shift_id) REFERENCES shifts (id) ON DELETE RESTRICT ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

START TRANSACTION;
INSERT INTO shift_rates (user_id, month, shift_id, rate)
SELECT m.user_id, m.month, s.id, m.morning_rate
FROM monthly_rates m JOIN shifts s ON s.code = 'MORNING';

INSERT INTO shift_rates (user_id, month, shift_id, rate)
SELECT m.user_id, m.month, s.id, m.afternoon_rate
FROM monthly_rates m JOIN shifts s ON s.code = 'AFTERNOON';
COMMIT;

SELECT code, is_system, sort_order FROM shifts WHERE code IN ('MORNING', 'AFTERNOON') ORDER BY sort_order;

SELECT
  2 * COUNT(*) AS expected_rows,
  COUNT(morning.id) + COUNT(afternoon.id) AS matched_rows
FROM monthly_rates AS legacy
LEFT JOIN shifts AS morning_shift ON morning_shift.code = 'MORNING'
LEFT JOIN shifts AS afternoon_shift ON afternoon_shift.code = 'AFTERNOON'
LEFT JOIN shift_rates AS morning ON morning.user_id = legacy.user_id AND CAST(morning.month AS BINARY) = CAST(legacy.month AS BINARY)
  AND morning.shift_id = morning_shift.id AND morning.rate = legacy.morning_rate
LEFT JOIN shift_rates AS afternoon ON afternoon.user_id = legacy.user_id AND CAST(afternoon.month AS BINARY) = CAST(legacy.month AS BINARY)
  AND afternoon.shift_id = afternoon_shift.id AND afternoon.rate = legacy.afternoon_rate;
