---
name: nodejs-ffmpeg-windows
description: >-
  Quy tắc phát triển Backend Node.js (server/) an toàn trên Windows cho CLAW3D CORP HQ:
  xử lý đường dẫn FFmpeg/.ass không crash, dùng URL tuyệt đối cổng 4000, cấu hình CORS đầy đủ
  và luôn có cơ chế fallback cho Render Video, TTS, Telegram và Zalo Bot.
---

# Node.js & FFmpeg on Windows Safety Rules (`server/`)

Áp dụng skill này khi chỉnh sửa `server/index.js`, `server/aiVideoPipeline.js`, `server/videoRenderer.js`, `server/ttsService.js`, `server/zaloBot.js`, `server/telegramBot.js`, hoặc `server/collector.js`.

## 1. Đường dẫn FFmpeg & Phụ đề `.ass` An toàn trên Windows
- Luôn resolve binary theo thứ tự: `ffmpeg-static` (kiểm tra `execFileSync(..., ['-version'])` chạy được) → `ffmpeg` trong `PATH`; luôn truyền `{ windowsHide: true }` cho mọi lệnh `execFile` / `execFileSync`.
- **Cấm truyền đường dẫn Windows chứa `\` hoặc `D:\...` trực tiếp vào filter `ass=` của FFmpeg:**
  - Cách ưu tiên: ghi file phụ đề tên ngắn (VD: `sub.ass`) trong thư mục tạm `jobDir`, truyền `cwd: jobDir` vào `execFile` và dùng filter ngắn `ass=sub.ass`.
  - Nếu buộc phải truyền đường dẫn đầy đủ, chuẩn hóa sang POSIX escaped: `.replace(/\\/g, '/').replace(/:/g, '\\:')`.
- **Bắt buộc chuẩn hóa đầu ra MP4 tương thích mọi thiết bị Windows/iOS/Android:**
  `-c:v libx264 -preset veryfast -crf 23 -pix_fmt yuv420p -color_range tv -c:a aac -b:a 128k -ar 44100 -ac 2 -movflags +faststart`.
  Trong `scale=...` luôn thêm `:out_range=tv` + `format=yuv420p` để tránh ra `yuvj420p`.

## 2. Luôn Có Fallback Khi Render Video, Tạo Ảnh & TTS
- **FFmpeg Complex Filter (`zoompan` + `xfade` + `ass`):** Luôn bọc trong `try/catch`; nếu lỗi, in chi tiết `stderr` ra terminal `server/` và tự động chạy **Fallback đơn giản** (`-f concat -safe 0 -i list.txt -i audio_mix.mp3 ... -shortest`) để đảm bảo **100% luôn ra file `.mp4` có hình và tiếng**.
- **Ảnh đầu vào:** Nếu nguồn ảnh ngoài lỗi mạng / trả `402/403/429`, chuyển ngay sang kho ảnh cache nội bộ (`server/assets/stock/`) hoặc vẽ ảnh HD bằng FFmpeg — tuyệt đối không để gãy job.
- **TTS Tiếng Việt:** Giữ cơ chế 2 tầng (`msedge-tts` → fallback MP3 tiếng Việt có cache) và đo thời lượng thực bằng `ffprobe` (có giá trị mặc định nếu `ffprobe` lỗi).

## 3. CORS, URL Tuyệt đối Cổng `4000` & Tải File Cưỡng bức
- Bật CORS đầy đủ trên `server/index.js`: `cors({ origin: true, credentials: true, exposedHeaders: ['Content-Disposition'] })`.
- Static route `/outputs` phải gắn `Access-Control-Allow-Origin: *`, `Cross-Origin-Resource-Policy: cross-origin`, `Accept-Ranges: bytes` và `Content-Type: video/mp4`.
- Route tải về `/api/ai-video/download/:filename` dùng `path.basename()` chống path traversal và gửi file qua `res.download()` kèm `Content-Disposition: attachment; filename="..."`.
- Mọi URL trả về Frontend (`videoUrl`, `downloadUrl`, `thumbnailUrl`, `imageUrl`) đều phải là **URL tuyệt đối** `http://localhost:4000/...`.

## 4. An toàn Bot Telegram / Zalo & ESM trên Windows
- Luôn xử lý chế độ **Standby / Fallback** khi chưa có `TELEGRAM_BOT_TOKEN`, chưa quét QR `zca-js`, hoặc máy không có GPU NVIDIA (`nvidia-smi`) — **không bao giờ** để server crash khi khởi động.
- Với package CommonJS cũ (như `node-telegram-bot-api` trên Node ESM), dùng `createRequire(import.meta.url)` để import an toàn.
- Mọi lỗi API phải trả JSON `{ ok: false, error: err.message }` kèm status HTTP phù hợp và log rõ ở terminal `server/`.
