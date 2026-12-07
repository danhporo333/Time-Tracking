// Tạo chuỗi ngẫu nhiên an toàn để dùng cho SESSION_SECRET
// Chạy: node specalkey.js
const { randomBytes } = require("node:crypto"); // eslint-disable-line @typescript-eslint/no-require-imports -- Script CommonJS chạy trực tiếp bằng Node.js.

// 32 byte ngẫu nhiên -> 64 ký tự hex (đủ yêu cầu tối thiểu 32 ký tự)
const secret = randomBytes(32).toString("hex");

console.log(secret);
