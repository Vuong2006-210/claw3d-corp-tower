---
name: zustand-store-sync
description: >-
  Quy tắc sử dụng Zustand selector chống re-render thừa và giữ đồng bộ dữ liệu thời gian thực
  giữa 6 Tab Business OS, 28 nhân sự AI 3D và trang bán hàng /shop trong CLAW3D CORP HQ.
---

# Zustand Selector & Multi-Module Sync Rules (CLAW3D CORP HQ)

Áp dụng skill này khi đọc/ghi state trên `src/store/businessStore.ts` (`useBusinessStore`) và `src/store/officeStore.ts` (`useOfficeStore`) hoặc kết nối luồng sự kiện với `AutonomousEngine.ts` và `/shop`.

## 1. Selector Nguyên tử — Chống Re-render Thừa
- **BẮT BUỘC** chọn từng slice/trường cụ thể bằng selector nguyên tử:
  ```ts
  const products = useBusinessStore((s) => s.products);
  const addOrder = useBusinessStore((s) => s.addOrder);
  ```
- **CẤM** gọi destructuring toàn bộ store (`const { products, orders } = useBusinessStore()`) trong component 3D hoặc HUD vì mọi tick cập nhật vị trí 28 nhân sự sẽ làm re-render toàn cây React.
- Nếu cần gom nhiều giá trị dẫn xuất (tổng doanh thu, đếm task theo trạng thái), bọc bằng `useMemo` dựa trên slice gốc hoặc dùng `useShallow` từ `zustand/react/shallow`.
- Bên ngoài React component (trong `AutonomousEngine.ts`, `DemoDirector.ts`, event handler không cần subscribe), luôn đọc/ghi qua `useBusinessStore.getState()` và `useOfficeStore.getState()`.

## 2. Single Source of Truth giữa 6 Tab OS, 28 Agent & `/shop`
Mọi nghiệp vụ đều đi qua action chuẩn của `useBusinessStore` để đồng bộ chéo tự động:
1. **Đơn hàng (POS Tab 1 & trang `/shop`):** Khi tạo đơn → tự trừ tồn kho (`products`), ghi phiếu thu (`cashbook` Tab 4), cập nhật Bảng LED doanh thu 3D, kích hoạt Khách/Shipper 3D và ghi nhận hành động nhân sự (`recordAgentAction`).
2. **Hủy đơn hàng:** Tự động hoàn tồn kho và ghi bút toán hoàn/điều chỉnh bên Tab 4 Tài chính.
3. **CRM Tab 2 (`@CS` / `@CS_VIP`):** Khi chốt lead → đẩy sang đơn hàng Tab 1 và cập nhật thông báo 3D.
4. **Marketing Tab 3 (`@CMO` / `@VideoEditor`):** Video xuất thành công tự lưu vào `marketingVideos`, cập nhật `activeStudioVideoUrl` lên TV 3D và ghi chiến dịch mới.
5. **Nhân sự & Kỹ thuật Tab 5–6 (`@COO` / `@HR` / `@CTO` / `@Dev`):** Giao việc Kanban phải đồng bộ ngay sang `dispatchAutonomousAction` cho đúng `@Role` trong 3D và hiển thị trên Widget Báo cáo ngày + Excel 4-Sheet.

## 3. Đồng bộ Giữa Các Tab Trình Duyệt (`/shop` ↔ Trụ sở 3D)
- Dữ liệu chia sẻ với trang công khai `/shop` phải lưu/đồng bộ qua `localStorage` + lắng nghe sự kiện `storage` (hoặc `BroadcastChannel`) và `persist` có kiểm soát — không lưu Blob URL tạm (`blob:`) vào `localStorage` mà dùng URL tuyệt đối từ Backend (`http://localhost:4000/outputs/...`).

## 4. Không Tạo Vòng Lặp Cập nhật Vô hạn
- Không gọi store setter vô điều kiện bên trong `useEffect` thiếu dependency guard; luôn kiểm tra thay đổi thực sự trước khi ghi state mới.
