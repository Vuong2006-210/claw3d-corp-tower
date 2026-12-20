---
name: superpowers
description: >-
  Quy trình phát triển phần mềm kỷ luật dựa trên obra/superpowers: bắt buộc brainstorming,
  lập kế hoạch chi tiết, rà soát rủi ro trước khi code và xác minh sạch lỗi (TypeScript,
  logic, runtime, build) trước khi kết luận hoàn thành.
---

# Superpowers — Disciplined Engineering Workflow

Dựa trên bộ kỹ năng chính chủ `obra/superpowers`. Tài liệu gốc chi tiết đã được tải về thư mục `references/`:
- [using-superpowers.md](./references/using-superpowers.md)
- [brainstorming.md](./references/brainstorming.md)
- [writing-plans.md](./references/writing-plans.md)
- [verification-before-completion.md](./references/verification-before-completion.md)

## Quy trình Bắt buộc 4 Giai đoạn

### 1. Brainstorming & Làm rõ Yêu cầu (Trước khi sửa code)
- Khảo sát ngữ cảnh dự án hiện có (file, store, API, ràng buộc OS/trình duyệt).
- Nếu yêu cầu có nhiều hướng thiết kế hoặc điểm mơ hồ ảnh hưởng kiến trúc, đề xuất phương án tối ưu kèm đánh đổi trước khi triển khai.
- Không đoán mù API hoặc tên trường — luôn đọc file nguồn trước.

### 2. Lập Kế hoạch Chi tiết (Writing Plans)
- Chia nhỏ công việc thành các bước tuần tự, phạm vi rõ ràng (file nào sửa gì, phụ thuộc nào cần kiểm tra).
- Rà soát toàn bộ rủi ro trước khi chạm vào code: phá vỡ tính năng cũ, vòng lặp vô hạn, xung đột z-index/tọa độ, lỗi đường dẫn Windows, CORS.

### 3. Thực thi Kỷ luật & Tự kiểm tra Từng bước
- Sửa đúng phạm vi đã lập kế hoạch, ưu tiên thay đổi tối thiểu, an toàn và có thể kiểm chứng.
- Xử lý lỗi tường minh ở cả Frontend lẫn Backend (không nuốt lỗi ngầm).

### 4. Xác minh Trước Khi Kết luận Hoàn thành (Verification Before Completion)
- **Cấm tuyên bố xong khi chưa có bằng chứng chạy thực tế** sau lần sửa cuối cùng.
- Luôn chạy đầy đủ: kiểm tra cú pháp Backend (`node --check`), kiểm tra kiểu tĩnh (`npx tsc --noEmit`), build production (`npm run build`) và kiểm thử endpoint/luồng runtime thực tế.
- Chỉ báo cáo kết quả thực sự quan sát được; nêu trung thực mọi hạn chế nếu có.
