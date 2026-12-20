---
name: safe-refactor-qa
description: >-
  Quy tắc sửa code an toàn cho CLAW3D CORP HQ: bảo toàn tính năng cũ, phạm vi sửa tối thiểu,
  kiểm tra cú pháp Backend, chạy npx tsc --noEmit và npm run build sạch lỗi trước khi kết thúc
  tác vụ.
---

# Safe Refactor & Pre-Delivery QA Rules (CLAW3D CORP HQ)

Áp dụng skill này trước và sau mọi lần chỉnh sửa mã nguồn Frontend (`src/`) hoặc Backend (`server/`).

## 1. Đọc Kỹ Trước Khi Sửa & Giữ Phạm vi Tối thiểu
- Luôn đọc đầy đủ đoạn mã liên quan trước khi chỉnh sửa; dùng `edit_file` cho thay đổi cục bộ thay vì ghi đè toàn bộ file lớn (`BusinessOSModal.tsx`, `OfficeEnvironment.tsx`, `businessStore.ts`).
- **Không phá vỡ tính năng hiện hữu:** Giữ nguyên cấu trúc 9 phòng ban 3D, 28 nhân sự AI, 6 Tab Business OS, trang `/shop`, Xuất Excel 4-Sheet, Widget Báo cáo ngày + Zalo, LabOps Hardware Monitor và AI Video Studio trừ khi người dùng yêu cầu thay đổi trực tiếp.
- Giữ nguyên contract API đang dùng giữa cổng `5173/5174`, `3001` và `4000`; khi nâng cấp route, duy trì tương thích ngược cho field/route cũ.

## 2. Quy tắc PowerShell 5.1 trên Windows
- Không dùng `&&` hay `||` trong lệnh terminal Windows PowerShell 5.1; luôn dùng `; if ($?) { ... }`.
- Khi cần kiểm tra cổng/endpoint, dùng `Invoke-WebRequest -UseBasicParsing` hoặc `Invoke-RestMethod`.

## 3. Bộ Kiểm tra Bắt buộc Trước Khi Kết thúc Tác vụ
Chạy tuần tự và **tự sửa dứt điểm** cho tới khi mọi bước trả mã thoát `0`:

1. **Kiểm tra cú pháp Backend** (nếu có sửa file trong `server/`):
   ```powershell
   node --check server/index.js; if ($?) { node --check server/aiVideoPipeline.js }
   ```
2. **Kiểm tra TypeScript toàn dự án (0 lỗi):**
   ```powershell
   npx tsc --noEmit
   ```
3. **Build Production Frontend (0 lỗi):**
   ```powershell
   npm run build
   ```
4. **Khởi động lại & Xác minh dịch vụ đang chạy** (nếu đã sửa Backend):
   - Khởi động lại `node server/index.js` và xác minh endpoint tương ứng trả `HTTP 200` (VD: `http://localhost:4000/api/ops/status`, `http://localhost:3001/api/health`, `http://localhost:5173/`).

## 4. Báo cáo Trung thực & Chính xác
- Chỉ báo cáo những lệnh, build, endpoint hoặc bài test thực sự đã chạy và quan sát kết quả.
- Nếu chưa kiểm tra trực quan trên trình duyệt (do chưa bật Chrome Debug / Playwright), ghi rõ phạm vi đã kiểm chứng và điểm người dùng nên mở kiểm tra thêm.
