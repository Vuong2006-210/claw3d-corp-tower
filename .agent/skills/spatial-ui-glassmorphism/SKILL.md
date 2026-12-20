---
name: spatial-ui-glassmorphism
description: >-
  Quy tắc thiết kế giao diện 2D HUD và Modal phong cách Spatial OS (Glassmorphism nền #0B1120)
  cho CLAW3D CORP HQ: chữ rõ không cắt, Topbar gọn 1 hàng, không che khuất tầm nhìn 3D và
  ngôn ngữ sản phẩm sạch thuật ngữ lập trình.
---

# Spatial OS Glassmorphism UI/UX Rules (CLAW3D CORP HQ)

Áp dụng skill này khi xây dựng hoặc chỉnh sửa mọi lớp giao diện 2D trong `src/components/` (`OfficeHUD.tsx`, `BusinessOSModal.tsx`, `AIVideoStudio.tsx`, `DailyReportHUD.tsx`, `LiveChatPanel.tsx`, `OfficeMinimap.tsx`).

## 1. Bảng màu & Chất liệu Spatial OS Glassmorphism
- **Nền kính chuẩn:** `bg-[#0B1120]/85` hoặc `bg-slate-950/85` kết hợp `backdrop-blur-xl` và viền mảnh `border border-white/12`.
- **Phân lớp độ sâu rõ ràng:** Card con bên trong dùng `bg-white/[0.04]` → hover `bg-white/[0.08]`, tránh đặt hộp đen đặc chồng lên nền tối tạo cảm giác nặng hoặc thừa khoảng trống.
- **Độ tương phản chữ:** Tiêu đề chính `text-white font-black/extrabold`, nội dung phụ `text-slate-300`, nhãn nhỏ tối thiểu `text-slate-400` (tránh chữ quá tối `text-slate-600` trên nền `#0B1120`).

## 2. Topbar Gọn 1 Hàng & Không Che Tầm Nhìn 3D
- Thanh **Topbar** giữ gọn trên **1 hàng duy nhất**, padding vừa phải, các nhóm nút liên quan gom thành pill gọn (tốc độ Auto-Pilot, Thời gian/Thời tiết, Quản trị OS, Báo cáo ngày).
- Các Widget nổi trên màn hình chính (`LiveChatPanel`, `OfficeMinimap`, `DailyReportHUD`) đặt sát mép, hỗ trợ **thu gọn / mở rộng**, luôn chừa ít nhất **65% vùng trung tâm** nhìn rõ văn phòng 3D.
- Z-index phân tầng rõ: `3D <Html>` (`1–10`) < `HUD nổi` (`20–30`) < `Dropdown/Widget` (`40`) < `BusinessOSModal / Dialog` (`50`).

## 3. Bố cục Cân đối, Chữ Rõ & Không Tràn Khung Hình
- Không để mảng trống lớn ở nửa dưới màn hình: với form cấu hình (như AI Video Studio), chia **2 cột cân đối** (`65% / 35%` hoặc lưới `12` cột) kèm khung Xem trước / Thư viện ở cột phải.
- **Cấm cắt chữ quan trọng** trong `<select>`, nút CTA và nhãn KPI; luôn kiểm tra `scrollWidth <= clientWidth` trên cả viewport `1280×720` và `1440×900`.
- Trên Modal lớn, phần header & tab bar cố định (`shrink-0`), phần nội dung bên trong cuộn mượt độc lập (`overflow-y-auto`).

## 4. Ngôn ngữ Sản phẩm Chuyên nghiệp (Không lộ thuật ngữ Dev)
- Tuyệt đối không đưa thuật ngữ kỹ thuật lập trình lên UI người dùng cuối (tránh `ffprobe`, `.ASS`, `WM ON`, `WebCodecs`, `InstancedMesh`, `Zustand`, `JSON`, `API 500`).
- Thay bằng mô tả lợi ích rõ ràng bằng tiếng Việt tự nhiên, kèm trạng thái phản hồi trực quan (`Đang xử lý`, `Hoàn tất`, hoặc khung báo lỗi đỏ dễ hiểu kèm cách khắc phục).
