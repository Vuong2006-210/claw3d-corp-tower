---
name: end-to-end-ai-video-producer
description: >-
  Điều phối trọn gói quy trình tạo 1 video AI hoàn chỉnh (kịch bản chuyển đổi cao, tạo cảnh quay
  AI chuyển động thật, lồng tiếng Việt khớp từng câu, phụ đề động karaoke, SFX + nhạc nền tự hạ
  âm lượng và xuất file .mp4 sẵn sàng đăng).
---

# End-to-End AI Video Producer (CLAW3D CORP HQ)

Skill này điều phối dây chuyền sản xuất **1 file Video AI `.mp4` hoàn chỉnh từ A → Z** cho YouTube Shorts / TikTok (`9:16`, `720×1280`) và YouTube (`16:9`, `1280×720`) trên Backend `server/aiVideoPipeline.js` và Frontend `src/components/AIVideoStudio.tsx`.

---

## Bước 1: Đạo diễn Kịch bản Viral (Hook → Vấn đề → Demo Sản phẩm → CTA)

1. Chia video thành **5–8 cảnh ngắn** (mỗi cảnh `3–6 giây`, nhịp cắt nhanh giữ chân người xem ngay 3 giây đầu).
2. Cấu trúc chuyển đổi bắt buộc:
   - **Cảnh 1 (Hook 0–3s):** Câu mở gây tò mò / kết quả đột phá + thẻ tiêu đề nổi bật 2 giây đầu.
   - **Cảnh 2 (Vấn đề):** Nêu đúng nỗi đau thực tế của khách hàng.
   - **Cảnh 3–6 (Demo & Lợi ích):** Trình diễn từng điểm mạnh nổi bật / số liệu / trải nghiệm sản phẩm.
   - **Cảnh cuối (CTA & Outro):** Ưu đãi + lời kêu gọi hành động rõ ràng (`Follow @nocvuong06 • Link ở Bio`).
3. Mỗi cảnh **bắt buộc** sinh đủ 4 trường chuẩn JSON:
   - `narration`: Lời thoại tiếng Việt tự nhiên, súc tích (`12–22` từ/cảnh).
   - `visualPrompt`: Mô tả tiếng Anh chi tiết về chủ thể, ánh sáng, góc máy, bố cục và chuyển động camera (không chứa chữ trong ảnh).
   - `cameraMotion`: Một trong các chế độ `push-in` | `orbit` | `pan-right` | `reveal`.
   - `sfx`: Hiệu ứng âm thanh điểm nhấn/chuyển cảnh `whoosh` | `pop` | `ding`.

---

## Bước 2: Tạo Cảnh Quay AI Chuyển Động Thật (2 Tầng Linh Hoạt)

### Tầng 1 — AI Video Clip thật (khi có API Key trong `.env`)
- Kiểm tra lần lượt các biến môi trường trong `.env` / `server/.env`:
  - `FAL_KEY` → Gọi Fal.ai (Kling / Wan / Luma / MiniMax) sinh clip `.mp4` chuyển động thật (Text-to-Video hoặc Image-to-Video từ ảnh sản phẩm trong kho).
  - `REPLICATE_API_TOKEN` → Gọi Replicate (Wan / Kling / MiniMax) sinh clip `.mp4` từng cảnh.
  - `GEMINI_API_KEY` → Gọi Gemini Veo (nếu bật) hoặc sinh kịch bản + ảnh AI nâng cao.
- Chuẩn hóa clip trả về về đúng kích thước (`720×1280` hoặc `1280×720`), `30 FPS`, `yuv420p` trước khi ghép.

### Tầng 2 — Fallback Miễn Phí 100% (Zero-Key, Không Bao Giờ Gián Đoạn)
- Khi không có API Key hoặc API ngoài quá tải/timeout:
  - Tạo ảnh sắc nét đúng tỷ lệ khung hình (`720×1280` cho `9:16` hoặc `1280×720` cho `16:9`), ưu tiên ảnh sản phẩm thật người dùng tải lên hoặc kho ảnh HD khớp chủ đề được cache tại `server/assets/stock/`.
  - Áp dụng chuyển động camera điện ảnh mượt **`30 FPS`** theo đúng `cameraMotion` của cảnh (`push-in`, `orbit`, `pan-right`, `reveal`) bằng Remotion spring/camera motion hoặc FFmpeg `zoompan` khử rung (`scale=...:out_range=tv,format=yuv420p`).
  - Luôn giữ Fallback FFmpeg `concat` đơn giản trong `try/catch` để **100% không bao giờ crash trên Windows**.

---

## Bước 3: Âm Thanh Chuẩn Studio (Voice + SFX + BGM Ducking)

1. **Lồng tiếng Việt từng cảnh:** Dùng `msedge-tts` (`vi-VN-HoaiMyNeural` / `vi-VN-NamMinhNeural`, có fallback MP3 tiếng Việt tự động khi socket bị nghẽn), điều chỉnh tốc độ `atempo` theo cấu hình người dùng.
2. **Đo thời lượng chuẩn bằng `ffprobe`:** Đo chính xác thời lượng từng file thoại `.mp3`, cộng thêm `0.35–0.45s` khoảng thở giữa các cảnh để hình ảnh luôn khớp **100%** với lời đọc.
3. **Chèn SFX & Trộn Nhạc nền (Audio Ducking):**
   - Nối toàn bộ track thoại thành 1 luồng liên tục và chuẩn hóa âm lượng chuẩn phát sóng bằng `loudnorm=I=-16:TP=-1.5:LRA=11`.
   - Chèn hiệu ứng chuyển cảnh nhẹ (`whoosh`, `pop`, `ding` ở mức âm lượng ~`25%–35%`) đúng mốc chuyển giữa các cảnh.
   - Trộn nhạc nền tự động ở mức **`15%–18%`** (`volume=0.16`, Audio Ducking) cùng track thoại `100%` qua `amix` + `alimiter=limit=0.95`.

---

## Bước 4: Đóng Gói Thành 1 File `.MP4` Hoàn Chỉnh & Tự Kiểm Tra Đầu Ra

1. **Ghép mượt & Đốt phụ đề Karaoke vùng an toàn:**
   - Nối toàn bộ cảnh thành 1 luồng video duy nhất bằng `xfade` (`fade` / `smoothleft` / `wipeleft`, `0.45s`).
   - Chia phụ đề thành từng cụm ngắn `6–9` từ/dòng, ghi file `sub.ass` mã hóa UTF-8 (có BOM) trong `jobDir` và chạy FFmpeg với `cwd: jobDir` + filter `ass=sub.ass` (tránh lỗi thoát dấu `:`/`\` trên Windows).
   - Đặt phụ đề trong **Safe Zone** (tránh mép phải nút tương tác và 20% mép dưới caption của TikTok/Shorts), gắn tùy chọn watermark thương hiệu (`@nocvuong06`) ở góc trên phải + thẻ Intro 2s & Outro chốt đơn.
2. **Xuất chuẩn mọi thiết bị & Trả URL tuyệt đối:**
   - Encode chuẩn:
     ```text
     -c:v libx264 -pix_fmt yuv420p -color_range tv -preset veryfast -crf 23 -c:a aac -b:a 128k -ar 44100 -ac 2 -movflags +faststart
     ```
   - Lưu thành phẩm tại `server/outputs/claw3d_ai_<jobId>.mp4`.
   - Trả về đầy đủ **URL tuyệt đối** cổng `4000`:
     - Phát trực tiếp: `http://localhost:4000/outputs/<filename>`
     - Tải cưỡng bức (`Content-Disposition: attachment`): `http://localhost:4000/api/ai-video/download/<filename>`
3. **Bước Tự Kiểm Tra Bắt Buộc (`ffprobe` Gate) Trước Khi Báo Thành Công:**
   - Kiểm tra file tồn tại trên đĩa và có dung lượng **`> 100 KB`** (`stat.size > 102400`).
   - Chạy `ffprobe` xác nhận file đầu ra chứa **đủ cả 2 stream `video` (`h264`, `yuv420p`) và `audio` (`aac`, `44100Hz`)** cùng `duration > 0`.
   - Nếu bất kỳ điều kiện nào không đạt → kích hoạt Fallback render hoặc trả về lỗi `{ ok: false, error }` rõ ràng lên giao diện, tuyệt đối không báo hoàn thành giả.
