---
name: agent-skills
description: >-
  Bộ quy tắc và kỹ năng thực chiến chuẩn kỹ sư phần mềm (kiến trúc sạch, code review,
  tách module, xử lý edge-case, tối ưu hiệu năng React/TypeScript/Node.js) kết hợp
  chuẩn chính chủ vercel-labs/agent-skills.
---

# Agent Skills — Engineering Best Practices

Nguồn tham chiếu chính chủ: `vercel-labs/agent-skills` (xem chi tiết tối ưu React & hiệu năng tại [vercel-react-best-practices.md](./references/vercel-react-best-practices.md)).

## 1. Kiến trúc Sạch & Tách Module
- **Single Responsibility:** Mỗi module/component đảm nhiệm đúng 1 trách nhiệm rõ ràng; tách logic nghiệp vụ/engine (`src/engine/`, `src/utils/`) khỏi lớp trình bày (`src/components/`).
- **Hợp đồng dữ liệu chặt chẽ:** Định nghĩa TypeScript `interface`/`type` tường minh cho state, props và API payload; tránh `any`.
- **Tái sử dụng trước khi tạo mới:** Kiểm tra helper, store selector và component sẵn có trong codebase trước khi viết mã mới.

## 2. Xử lý Edge-Case & Độ tin cậy
- Luôn kiểm tra dữ liệu rỗng, `null`/`undefined`, mảng trống, chia cho `0`, lỗi mạng/timeout và ký tự đặc biệt (đường dẫn Windows, UTF-8 tiếng Việt).
- Mọi lời gọi API/IO bất đồng bộ phải có `try/catch`, thông báo lỗi rõ ràng cho người dùng và cơ chế fallback an toàn.
- Dọn dẹp tài nguyên (`clearInterval`, `AbortController`, `URL.revokeObjectURL`, Three.js `dispose()`) trong cleanup để tránh rò rỉ bộ nhớ.

## 3. Tối ưu Hiệu năng (React / TypeScript / Node.js)
- Loại bỏ waterfall bất đồng bộ: chạy song song bằng `Promise.all` khi các tác vụ độc lập.
- Tránh re-render thừa: dùng selector nguyên tử, memo hóa tính toán nặng và không tạo object/hàm mới không cần thiết trong vòng render nóng.
- Giảm kích thước bundle và tránh tải tài nguyên nặng khi chưa cần.

## 4. Quy chuẩn Code Review Trước Khi Bàn giao
1. Đọc lại diff của từng file đã sửa để chắc chắn không phá vỡ tính năng đang chạy.
2. Xác minh không còn biến/import thừa, không còn log debug rác và không rò rỉ bí mật (`.env`, API key).
3. Chạy kiểm tra cú pháp, `npx tsc --noEmit` và `npm run build` sạch lỗi trước khi kết thúc.
