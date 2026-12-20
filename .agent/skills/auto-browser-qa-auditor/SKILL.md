---
name: auto-browser-qa-auditor
description: >-
  Tự động khởi chạy dự án ở chế độ nền, dùng Headless Chrome (Playwright) mở trình duyệt ngầm
  để kiểm thử giao diện, bắt lỗi Console/Network/WebGL và đối chiếu toàn bộ dự án để đề xuất
  hạng mục cần nâng cấp cho CLAW3D CORP HQ.
---

# Auto Browser QA Auditor (CLAW3D CORP HQ)

Skill này thực thi quy trình kiểm thử tự động toàn trình bằng **Headless Chrome (Playwright)** trên **CLAW3D CORP HQ**, thu thập bằng chứng lỗi thực tế và xuất báo cáo nâng cấp ưu tiên.

---

## Bước 1: Kiểm tra & Khởi chạy ngầm Server

1. Kiểm tra các cổng đang lắng nghe trên máy:
   - **Frontend (Vite):** `http://localhost:5173` (hoặc `http://localhost:5174`)
   - **Office 3D WS Backend:** `http://localhost:3001/api/health`
   - **Business / LabOps / AI Video Backend:** `http://localhost:4000/api/ops/status`
2. Nếu **chưa** chạy đủ Frontend hoặc Backend:
   - Khởi chạy ngầm lệnh `npm run dev:all` (theo `package.json`: chạy đồng thời `server :3001`, `ops :4000`, `client :5173`) và **ghi nhớ PID/TaskId** của tiến trình vừa mở để dừng lại ở Bước 3.
   - Đợi tối đa 25 giây cho tới khi cả Frontend (`HTTP 200`) và Backend `:4000` (`HTTP 200`) sẵn sàng.
   - Nếu server đã chạy sẵn từ trước của người dùng, **không** giết tiến trình sẵn có khi kết thúc.

---

## Bước 2: Chạy Headless Chrome bằng Playwright

1. Kiểm tra `playwright` đã sẵn sàng chưa. Nếu chưa có Chromium:
   ```powershell
   npx playwright install chromium
   ```
2. Tạo thư mục ảnh chụp kiểm thử nếu chưa tồn tại: `.agent/qa-screenshots/`.
3. Chạy một script Node.js tạm dùng `chromium.launch({ headless: true })` (viewport `1440x900`, bật WebGL flag nếu cần: `--use-gl=angle --enable-webgl`) thực hiện đủ các bước sau:
   - **Lắng nghe sự kiện toàn phiên:**
     - `page.on('console')`: ghi lại toàn bộ `error` và các `warning` nghiêm trọng (WebGL context lost, React key/hydration, Three.js shader/texture error, Zustand max update depth).
     - `page.on('pageerror')`: ghi lại mọi uncaught exception.
     - `page.on('response')`: ghi lại mọi request có `status() >= 400` (URL, status, method).
   - **Đo hiệu năng ban đầu:** ghi nhận thời gian `DOMContentLoaded`, `load`, sự hiện diện của `<canvas>` 3D và kiểm tra lỗi tràn ngang `document.documentElement.scrollWidth > document.documentElement.clientWidth`.
   - **Chụp ảnh màn hình chính 3D:** `.agent/qa-screenshots/01-home-3d.png`.
   - **Kiểm tra Widget Báo cáo ngày:** mở nút `📋 Báo cáo ngày` trên Topbar → xác nhận hiển thị đúng không tràn khung hình → chụp `.agent/qa-screenshots/02-daily-report.png` → đóng lại.
   - **Mở `Quản trị OS` & duyệt đủ 6 Tab:**
     1. `1. Bán Hàng & Kho`
     2. `2. Khách Hàng CRM`
     3. `3. Marketing & AI`
     4. `4. Tiền & Báo Cáo`
     5. `5. Nhân Sự & Việc`
     6. `6. Kĩ Thuật`
     - Tại **mỗi Tab**:
       - Đợi `600ms` để dữ liệu & API ổn định.
       - Kiểm tra tràn khung hình ngang (`scrollWidth > clientWidth`) trên modal và các container chính.
       - Kiểm tra không có nhãn 3D `<Html>` nào nổi đè lên Modal 2D (z-index leak).
       - Chụp ảnh `.agent/qa-screenshots/03-tab-<1..6>.png`.
   - Đóng `browser.close()` sạch sẽ trong khối `finally`.

---

## Bước 3: Dọn dẹp & Xuất Báo Cáo Nâng Cấp (3 Phần Tiếng Việt)

1. **Dừng tiến trình chạy ngầm:** Chỉ dừng các tiến trình `npm run dev:all` do chính script QA vừa khởi chạy ở Bước 1; xóa file script tạm nếu có (giữ lại ảnh trong `.agent/qa-screenshots/` để đối chiếu trực quan).
2. **Đọc nhanh ảnh chụp** (khi phát hiện lỗi UI/overflow) và đối chiếu với mã nguồn liên quan (`src/components/`, `src/store/`, `server/`).
3. **Trả về báo cáo ngắn gọn, rõ ràng gồm đúng 3 phần bằng tiếng Việt:**
   - **Phần 1 — Lỗi thực tế vừa bắt được trên Chrome:** Phân loại rõ `Console Error` / `API >= 400` / `WebGL` / `UI bị đè hoặc tràn khung hình` (nêu rõ Tab, URL, thông báo lỗi). Nếu sạch lỗi, ghi rõ `0 lỗi`.
   - **Phần 2 — Đánh giá hiệu năng & UX:** Tốc độ tải trang, dấu hiệu re-render thừa/tụt FPS, độ gọn Topbar & Modal 6 Tab, tình trạng hiển thị chữ/ảnh.
   - **Phần 3 — Danh sách đề xuất nâng cấp ưu tiên:** Xếp theo thứ tự **P0 (Sửa gấp) → P1 (Quan trọng) → P2 (Mở rộng thêm)**, kèm file liên quan.
4. **Kết thúc bằng câu hỏi hành động:** Hỏi rõ người dùng: *"Bạn có muốn tôi tự động sửa ngay các lỗi / triển khai các hạng mục ưu tiên trên không?"*
