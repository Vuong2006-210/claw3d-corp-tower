---
name: r3f-3d-performance
description: >-
  Quy tắc tối ưu Three.js và React Three Fiber (R3F) giữ ổn định 60 FPS cho văn phòng 3D
  28 nhân sự trong CLAW3D CORP HQ: dùng InstancedMesh, cấm setState trong useFrame, quản lý
  z-index thẻ <Html> không đè Modal 2D và giới hạn đổ bóng.
---

# R3F & Three.js 60 FPS Performance Rules (CLAW3D CORP HQ)

Áp dụng skill này mỗi khi thêm, sửa hoặc tối ưu các component 3D trong `src/components/` (`OfficeEnvironment.tsx`, `AgentAvatar.tsx`, `InstancedWorkstations.tsx`, `OutdoorScenery.tsx`, `OutdoorHighTech.tsx`, `IndoorHighTech.tsx`, `VisitorSystem.tsx`).

## 1. Bắt buộc dùng `InstancedMesh` cho vật thể lặp lại
- Mọi cụm đối tượng lặp từ **4 phần tử trở lên** (28 cụm bàn/ghế/màn hình, đèn âm đất, tấm pin mặt trời, trụ sạc EV, đèn LED server, cây/bụi cây) **phải** gộp bằng `THREE.InstancedMesh`.
- Khởi tạo `new THREE.Object3D()`, `new THREE.Color()`, `new THREE.Vector3()` bên ngoài `useFrame` hoặc trong `useMemo` — **không** cấp phát object mới mỗi khung hình.

## 2. Tuyệt đối không gọi `setState` trong `useFrame`
- Mọi chuyển động liên tục (quay radar, cánh quạt drone/tua-bin, đi bộ nhân vật, đổi màu đèn nháy, AGV di chuyển) phải cập nhật trực tiếp qua `ref.current.position / rotation / scale` hoặc `instancedMesh.setMatrixAt / setColorAt`.
- Luôn clamp `delta` (`const dt = Math.min(delta, 0.05)`) để chống giật vị trí khi người dùng chuyển tab trình duyệt.
- Với hiệu ứng không cần 60Hz (như nháy đèn LED server), throttle bằng bộ đếm thời gian (`~5–8Hz`) thay vì cập nhật mọi frame.

## 3. Quản lý `z-index` của `<Html>` (drei) không đè Modal 2D
- Luôn truyền `zIndexRange={[1, 10]}` cho mọi nhãn 3D `<Html>` (tên phòng, bong bóng thoại, tên nhân sự).
- Ẩn toàn bộ nhãn 3D `<Html>` khi bất kỳ Modal 2D nào đang mở (`showBusinessOS || showKanban || showApprovals || showDailyReport`) để giữ khung hình sạch và giảm tải DOM overlay.

## 4. Giới hạn Đổ bóng (Shadow) & Đèn (Lighting)
- Chỉ bật `castShadow` trên vật thể chính (nhân vật, bàn lớn, tường đặc); **tắt** `castShadow` trên phụ kiện nhỏ, đèn LED, vật kính trong suốt và vật thể ngoại khu ở xa.
- Giữ duy nhất 1 nguồn `DirectionalLight` đổ bóng chính (`PCFSoftShadowMap`), giới hạn số lượng `pointLight` phát sáng trong phòng và tắt `toneMapped={false}` có chọn lọc cho vật liệu `emissive`.
- Luôn `dispose()` các `CanvasTexture`, `VideoTexture`, `Geometry`, `Material` tự tạo trong cleanup `useEffect`.

## 5. Bảo toàn Layout 9 Phòng & 28 Bàn làm việc
- Trước khi đặt vật thể 3D mới, đối chiếu tọa độ với `src/shared/officeData.ts` (`ZONES`, `AGENTS`, `OFFICE_WALLS`) để đảm bảo hành lang thông thoáng (`>= 1.3m`) và không chắn đường tìm đường A* của 28 nhân sự AI.
