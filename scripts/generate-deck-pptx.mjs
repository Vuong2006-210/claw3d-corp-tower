import fs from 'fs';
import path from 'path';
import PptxGenJS from 'pptxgenjs';

const SHOTS_DIR =
  process.argv[2] ||
  'C:\\Users\\HBK\\.gemini\\antigravity\\brain\\1850aef9-08d4-47af-8679-c851aac890a7\\scratch\\deck-shots';
const OUTPUT_PPTX =
  process.argv[3] || path.resolve('CLAW3D_CORP_TOWER_ThuyetTrinh.pptx');

const C = {
  bg: '070C18',
  bgCard: '0F172A',
  bgCardAlt: '111C33',
  border: '1E293B',
  cyan: '22D3EE',
  emerald: '34D399',
  amber: 'FBBF24',
  fuchsia: 'E879F9',
  rose: 'FB7185',
  white: 'F8FAFC',
  muted: '94A3B8',
  slate: 'CBD5E1',
  darkText: '020617',
};

const FONT = 'Segoe UI';

function shotPath(name) {
  const p = path.join(SHOTS_DIR, name);
  return fs.existsSync(p) ? p : null;
}

function decorateSlide(slide, pageNum, totalPages, sectionTag) {
  slide.background = { color: C.bg };
  // Top thin neon gradient-like bar
  slide.addShape('rect', { x: 0, y: 0, w: 6.67, h: 0.06, fill: { color: C.cyan } });
  slide.addShape('rect', { x: 6.67, y: 0, w: 6.67, h: 0.06, fill: { color: C.emerald } });

  // Header tag + Footer
  if (sectionTag) {
    slide.addText(sectionTag.toUpperCase(), {
      x: 0.55,
      y: 0.24,
      w: 7,
      h: 0.28,
      fontFace: FONT,
      fontSize: 9.5,
      bold: true,
      color: C.cyan,
      charSpacing: 1.5,
    });
  }

  slide.addShape('line', {
    x: 0.55,
    y: 7.06,
    w: 12.23,
    h: 0,
    line: { color: C.border, width: 1 },
  });
  slide.addText('CLAW3D CORP TOWER  ·  3D Spatial Business OS & 60 Autonomous AI Agents', {
    x: 0.55,
    y: 7.12,
    w: 9.5,
    h: 0.28,
    fontFace: FONT,
    fontSize: 9,
    color: C.muted,
  });
  slide.addText(`${pageNum} / ${totalPages}`, {
    x: 11.4,
    y: 7.12,
    w: 1.38,
    h: 0.28,
    fontFace: FONT,
    fontSize: 9.5,
    bold: true,
    color: C.cyan,
    align: 'right',
  });
}

function addFramedScreenshot(slide, imgFile, { x, y, w, h, borderColor = C.cyan, caption = '' }) {
  // Card bezel behind image
  slide.addShape('roundRect', {
    x: x - 0.06,
    y: y - 0.06,
    w: w + 0.12,
    h: h + (caption ? 0.42 : 0.12),
    fill: { color: C.bgCard },
    line: { color: borderColor, width: 1.25 },
    rectRadius: 0.12,
  });

  const full = shotPath(imgFile);
  if (full) {
    slide.addImage({
      path: full,
      x,
      y,
      w,
      h,
      sizing: { type: 'contain', w, h },
    });
  } else {
    slide.addText(`[Ảnh: ${imgFile}]`, {
      x,
      y: y + h / 2 - 0.2,
      w,
      h: 0.4,
      align: 'center',
      fontFace: FONT,
      fontSize: 12,
      color: C.muted,
    });
  }

  if (caption) {
    slide.addText(caption, {
      x,
      y: y + h + 0.04,
      w,
      h: 0.28,
      fontFace: FONT,
      fontSize: 9.5,
      italic: true,
      color: C.muted,
      align: 'center',
    });
  }
}

function addFeatureBulletCard(slide, { x, y, w, h, title, desc, accent = C.cyan }) {
  slide.addShape('roundRect', {
    x,
    y,
    w,
    h,
    fill: { color: C.bgCard },
    line: { color: C.border, width: 1 },
    rectRadius: 0.1,
  });
  slide.addShape('rect', {
    x,
    y: y + 0.1,
    w: 0.07,
    h: h - 0.2,
    fill: { color: accent },
  });
  slide.addText(title, {
    x: x + 0.2,
    y: y + 0.1,
    w: w - 0.3,
    h: 0.3,
    fontFace: FONT,
    fontSize: 12,
    bold: true,
    color: C.white,
  });
  slide.addText(desc, {
    x: x + 0.2,
    y: y + 0.4,
    w: w - 0.3,
    h: h - 0.48,
    fontFace: FONT,
    fontSize: 10,
    color: C.slate,
    valign: 'top',
  });
}

function addKpiPill(slide, { x, y, w, h, value, label, accent = C.cyan }) {
  slide.addShape('roundRect', {
    x,
    y,
    w,
    h,
    fill: { color: C.bgCardAlt },
    line: { color: accent, width: 1 },
    rectRadius: 0.1,
  });
  slide.addText(value, {
    x,
    y: y + 0.1,
    w,
    h: 0.42,
    fontFace: FONT,
    fontSize: 20,
    bold: true,
    color: accent,
    align: 'center',
  });
  slide.addText(label, {
    x: x + 0.06,
    y: y + 0.52,
    w: w - 0.12,
    h: 0.34,
    fontFace: FONT,
    fontSize: 9.5,
    color: C.slate,
    align: 'center',
  });
}

async function buildDeck() {
  const pptx = new PptxGenJS();
  pptx.layout = 'LAYOUT_WIDE';
  pptx.author = 'Nguyễn Ngọc Vương';
  pptx.company = 'CLAW3D CORP TOWER';
  pptx.subject = 'Hệ Điều Hành Doanh Nghiệp 3D & 60 Trợ Lý AI Tự Chủ';
  pptx.title = 'CLAW3D CORP TOWER — Thuyết Trình Dự Án';

  const TOTAL = 12;

  // =========================================================================
  // SLIDE 1: HERO COVER
  // =========================================================================
  {
    const s = pptx.addSlide();
    s.background = { color: C.bg };
    s.addShape('rect', { x: 0, y: 0, w: 13.333, h: 0.08, fill: { color: C.cyan } });

    // Badge
    s.addShape('roundRect', {
      x: 0.55,
      y: 0.65,
      w: 4.35,
      h: 0.36,
      fill: { color: '0E293B' },
      line: { color: C.cyan, width: 1 },
      rectRadius: 0.18,
    });
    s.addText('⚡ SPATIAL OS · ENTERPRISE AI PLATFORM v7.0', {
      x: 0.65,
      y: 0.7,
      w: 4.15,
      h: 0.26,
      fontFace: FONT,
      fontSize: 9.5,
      bold: true,
      color: C.cyan,
    });

    s.addText('CLAW3D CORP\nTOWER', {
      x: 0.55,
      y: 1.2,
      w: 5.3,
      h: 1.65,
      fontFace: FONT,
      fontSize: 40,
      bold: true,
      color: C.white,
      lineSpacingMultiple: 1.05,
    });

    s.addText(
      'Văn Phòng Ảo 3D 4 Tầng · 60 Nhân Sự AI Tự Chủ\nKết Hợp Business OS 7 Phân Hệ, AI Video Studio MC,\nKho Tri Thức RAG, Workflow Tự Động & Bot Zalo 24/7',
      {
        x: 0.55,
        y: 2.95,
        w: 5.3,
        h: 1.25,
        fontFace: FONT,
        fontSize: 13,
        color: C.slate,
        lineSpacingMultiple: 1.35,
      }
    );

    // 3 quick hero stats
    addKpiPill(s, { x: 0.55, y: 4.45, w: 1.65, h: 0.92, value: '4 Tầng', label: '15 Phòng Ban 3D', accent: C.cyan });
    addKpiPill(s, { x: 2.32, y: 4.45, w: 1.65, h: 0.92, value: '60 AI', label: 'Nhân Sự Tự Chủ', accent: C.emerald });
    addKpiPill(s, { x: 4.09, y: 4.45, w: 1.65, h: 0.92, value: '24/7', label: 'Cloud Railway', accent: C.amber });

    // Presenter / Links card
    s.addShape('roundRect', {
      x: 0.55,
      y: 5.65,
      w: 5.2,
      h: 1.2,
      fill: { color: C.bgCard },
      line: { color: C.border, width: 1 },
      rectRadius: 0.12,
    });
    s.addText(
      [
        { text: 'Thực hiện: ', options: { bold: true, color: C.muted } },
        { text: 'Nguyễn Ngọc Vương (@nocvuong06)\n', options: { bold: true, color: C.white } },
        { text: 'Live Cloud: ', options: { bold: true, color: C.muted } },
        { text: 'claw3d-app-production.up.railway.app\n', options: { color: C.cyan } },
        { text: 'GitHub: ', options: { bold: true, color: C.muted } },
        { text: 'github.com/Vuong2006-210/claw3d-corp-tower', options: { color: C.emerald } },
      ],
      { x: 0.75, y: 5.78, w: 4.85, h: 0.96, fontFace: FONT, fontSize: 10.5, lineSpacingMultiple: 1.35 }
    );

    // Right Hero Live 3D Screenshot
    addFramedScreenshot(s, '01_tower_3d_overview.png', {
      x: 6.05,
      y: 0.95,
      w: 6.72,
      h: 5.25,
      borderColor: C.cyan,
      caption: 'Ảnh chụp thực tế giao diện 3D 4 tầng CLAW3D CORP TOWER (Spatial OS HUD)',
    });
  }

  // =========================================================================
  // SLIDE 2: BÀI TOÁN & GIẢI PHÁP ĐỘT PHÁ
  // =========================================================================
  {
    const s = pptx.addSlide();
    decorateSlide(s, 2, TOTAL, '01 · TỔNG QUAN & GIÁ TRỊ THỰC TIỄN');
    s.addText('Bài Toán Doanh Nghiệp & Giải Pháp CLAW3D', {
      x: 0.55,
      y: 0.55,
      w: 12,
      h: 0.55,
      fontFace: FONT,
      fontSize: 25,
      bold: true,
      color: C.white,
    });

    // Left: Problems
    s.addShape('roundRect', {
      x: 0.55,
      y: 1.3,
      w: 5.9,
      h: 5.45,
      fill: { color: '170F1C' },
      line: { color: C.rose, width: 1 },
      rectRadius: 0.14,
    });
    s.addText('⚠️ Thách Thức Vận Hành Truyền Thống', {
      x: 0.8,
      y: 1.5,
      w: 5.4,
      h: 0.4,
      fontFace: FONT,
      fontSize: 15,
      bold: true,
      color: C.rose,
    });
    const problems = [
      ['Phần mềm rời rạc, khó quan sát', 'POS bán hàng, kho, CRM, tài chính, marketing nằm rải rác nhiều công cụ rời rạc.'],
      ['Chi phí nhân sự & trực kênh 24/7 cao', 'Bỏ lỡ khách hỏi đêm khuya, phản hồi chậm, không tự đối soát chuyển khoản.'],
      ['Sản xuất nội dung Video tốn thời gian', 'Viết kịch bản, quay MC, thu âm, ghép phụ đề mất nhiều ngày cho 1 clip TikTok.'],
      ['AI phổ thông thiếu dữ liệu nội bộ', 'Chatbot thường trả lời chung chung, sai giá/chính sách và không tự thực thi việc.'],
    ];
    problems.forEach(([t, d], i) => {
      addFeatureBulletCard(s, {
        x: 0.8,
        y: 2.08 + i * 1.12,
        w: 5.4,
        h: 0.98,
        title: t,
        desc: d,
        accent: C.rose,
      });
    });

    // Right: Solutions
    s.addShape('roundRect', {
      x: 6.85,
      y: 1.3,
      w: 5.93,
      h: 5.45,
      fill: { color: '0A1E24' },
      line: { color: C.emerald, width: 1.2 },
      rectRadius: 0.14,
    });
    s.addText('✅ Giải Pháp Đột Phá CLAW3D CORP TOWER', {
      x: 7.1,
      y: 1.5,
      w: 5.4,
      h: 0.4,
      fontFace: FONT,
      fontSize: 15,
      bold: true,
      color: C.emerald,
    });
    const solutions = [
      ['Hợp nhất 7 phân hệ trong Tòa nhà 3D 4 tầng', 'Nhìn trực quan 60 AI Agents làm việc, họp giao ban có tiếng nói và đồng bộ số liệu thật.'],
      ['Chốt đơn & đối soát dòng tiền 24/7', 'Trang /shop + AI tư vấn tồn kho + mã VietQR tự gạch nợ qua Webhook SePay + báo Bot Zalo.'],
      ['AI Video Studio Pro tự động 1-Click', 'Gemini 3 viết kịch bản, ghép MC người thật khớp giọng nói & sóng âm, xuất .MP4 30 FPS.'],
      ['Kho Tri Thức RAG + Workflow Đa Agent', 'AI thuộc nằm lòng bảng giá/bảo hành (trích nguồn chính xác) và tự chạy dây chuyền liên phòng.'],
    ];
    solutions.forEach(([t, d], i) => {
      addFeatureBulletCard(s, {
        x: 7.1,
        y: 2.08 + i * 1.12,
        w: 5.42,
        h: 0.98,
        title: t,
        desc: d,
        accent: C.emerald,
      });
    });
  }

  // =========================================================================
  // SLIDE 3: KIẾN TRÚC HỆ THỐNG & STACK CÔNG NGHỆ
  // =========================================================================
  {
    const s = pptx.addSlide();
    decorateSlide(s, 3, TOTAL, '02 · KIẾN TRÚC KỸ THUẬT FULL-STACK');
    s.addText('Kiến Trúc Unified Cloud & Công Nghệ Cốt Lõi', {
      x: 0.55,
      y: 0.55,
      w: 12,
      h: 0.55,
      fontFace: FONT,
      fontSize: 25,
      bold: true,
      color: C.white,
    });

    const cols = [
      {
        title: '🎨 Lớp Giao Diện 3D & HUD',
        accent: C.cyan,
        items: [
          'React 19 + TypeScript + Vite 6',
          'React Three Fiber & Three.js (60 FPS)',
          'Zustand Atomic Selectors (không re-render thừa)',
          'Spatial OS Glassmorphism (Tailwind CSS v4)',
          'Smart 2-Tier Character LOD & Modal GPU Pause',
          'Public /shop · /track · Mobile PWA /mobile',
        ],
      },
      {
        title: '⚙️ Lớp Core Backend & Realtime',
        accent: C.emerald,
        items: [
          'Node.js 22 Unified Container (start-prod.mjs)',
          'Core Ops API + Static SPA + WebSocket Proxy (:4000)',
          '3D Multi-Agent Simulation Engine (:3001)',
          'JWT RBAC phân quyền (Chairman / Finance / Sales / Tech)',
          'Persistent Volume /data + Supabase PostgreSQL Sync',
          'Webhook SePay / VietQR & Bot Zalo 24/7',
        ],
      },
      {
        title: '🧠 Lớp Trí Tuệ AI & Media Pipeline',
        accent: C.fuchsia,
        items: [
          'Google Gemini 3 (gemini-3.1-flash-lite / 3-flash)',
          'Kho Tri Thức RAG (BM25 + Bigram, đọc PDF/MD/CSV)',
          'Tool-Calling Agents & Live Voice Meeting (Mic)',
          'AI Workflow Engine (n8n-style + 3D Handoff)',
          'FFmpeg + Edge Neural TTS + Voice Clone ElevenLabs',
          'Talking MC Composer & Fal SadTalker Lip-Sync',
        ],
      },
    ];

    cols.forEach((col, i) => {
      const x = 0.55 + i * 4.18;
      s.addShape('roundRect', {
        x,
        y: 1.35,
        w: 3.88,
        h: 4.35,
        fill: { color: C.bgCard },
        line: { color: col.accent, width: 1.2 },
        rectRadius: 0.14,
      });
      s.addText(col.title, {
        x: x + 0.18,
        y: 1.52,
        w: 3.52,
        h: 0.38,
        fontFace: FONT,
        fontSize: 13.5,
        bold: true,
        color: col.accent,
      });
      s.addShape('line', { x: x + 0.18, y: 1.96, w: 3.52, h: 0, line: { color: C.border, width: 1 } });

      s.addText(
        col.items.map((it) => ({
          text: `• ${it}\n`,
          options: { color: C.slate, breakLine: false },
        })),
        {
          x: x + 0.18,
          y: 2.08,
          w: 3.52,
          h: 3.45,
          fontFace: FONT,
          fontSize: 10.5,
          lineSpacingMultiple: 1.48,
          valign: 'top',
        }
      );
    });

    // Bottom Architecture Flow Bar
    s.addShape('roundRect', {
      x: 0.55,
      y: 5.95,
      w: 12.23,
      h: 0.88,
      fill: { color: C.bgCardAlt },
      line: { color: C.cyan, width: 1 },
      rectRadius: 0.12,
    });
    s.addText(
      'LUỒNG DỮ LIỆU THỜI GIAN THỰC:   Khách hàng (/shop)  →  AI Tư vấn RAG  →  Đơn DB + VietQR  →  Webhook SePay  →  Workflow Đa Agent  →  3D Handoff & Bot Zalo',
      {
        x: 0.7,
        y: 6.18,
        w: 11.9,
        h: 0.42,
        fontFace: FONT,
        fontSize: 11.2,
        bold: true,
        color: C.white,
        align: 'center',
      }
    );
  }

  // =========================================================================
  // SLIDE 4: TÒA NHÀ 3D 4 TẦNG, 60 AI AGENTS & TỐI ƯU 60 FPS
  // =========================================================================
  {
    const s = pptx.addSlide();
    decorateSlide(s, 4, TOTAL, '03 · KHÔNG GIAN 3D & HIỆU NĂNG 60 FPS');
    s.addText('Tòa Nhà 4 Tầng · 60 Nhân Sự AI & Tối Ưu Siêu Mượt', {
      x: 0.55,
      y: 0.55,
      w: 12,
      h: 0.55,
      fontFace: FONT,
      fontSize: 24,
      bold: true,
      color: C.white,
    });

    addFramedScreenshot(s, '02_floor1_meeting_3d.png', {
      x: 0.55,
      y: 1.3,
      w: 7.45,
      h: 5.15,
      borderColor: C.cyan,
      caption: 'Cận cảnh Tầng 1: Phòng Họp Trung Tâm, nhân sự 3D, Thanh thang máy dọc & nút ⚡ Mượt',
    });

    addFeatureBulletCard(s, {
      x: 8.3,
      y: 1.3,
      w: 4.48,
      h: 1.18,
      title: '🏢 4 Tầng · 15 Phòng Ban · 60 Agents',
      desc: 'T1 Điều hành/Sales/Tech · T2 AI Lab/Học viện · T3 Cloud NOC/Media Hub · T4 HĐQT/Sky VIP. Thang máy 3D & chế độ Tách tầng.',
      accent: C.cyan,
    });
    addFeatureBulletCard(s, {
      x: 8.3,
      y: 2.62,
      w: 4.48,
      h: 1.18,
      title: '🔊 Họp Giao Ban Có Giọng Nói Riêng',
      desc: 'Từng nhân sự mang giọng Neural tiếng Việt riêng, phát biểu lần lượt không chồng tiếng, có vòng sáng chân & phụ đề trực tiếp.',
      accent: C.emerald,
    });
    addFeatureBulletCard(s, {
      x: 8.3,
      y: 3.94,
      w: 4.48,
      h: 1.18,
      title: '⚡ Giảm 85% Draw Calls (60 FPS)',
      desc: '12-mesh Shared-Geometry LOD, cắt tầng thông minh, tự đóng băng GPU về 0% khi mở bảng 2D & Auto-FPS Guard chống đơ màn.',
      accent: C.amber,
    });
    addFeatureBulletCard(s, {
      x: 8.3,
      y: 5.26,
      w: 4.48,
      h: 1.18,
      title: '🎮 Nhiều Chế Độ Tương Tác',
      desc: 'Đi dạo góc nhìn Chủ tịch (WASD), Auto-Demo thuyết trình 3 phút, Bản đồ nhiệt phòng ban, Multiplayer & Chụp ảnh PNG.',
      accent: C.fuchsia,
    });
  }

  // =========================================================================
  // SLIDE 5: AI BRAIN HUD — TOOL-CALLING & HỌP MIC 3D
  // =========================================================================
  {
    const s = pptx.addSlide();
    decorateSlide(s, 5, TOTAL, '04 · TRUNG TÂM TRÍ TUỆ AI GEMINI 3');
    s.addText('AI Brain: Sai Việc Thật (Tool-Calling) & Họp Mic 3D', {
      x: 0.55,
      y: 0.55,
      w: 12,
      h: 0.55,
      fontFace: FONT,
      fontSize: 24,
      bold: true,
      color: C.white,
    });

    addFeatureBulletCard(s, {
      x: 0.55,
      y: 1.3,
      w: 4.55,
      h: 1.22,
      title: '🧠 Tự Động Kết Nối Gemini 3',
      desc: 'Hỗ trợ cascade gemini-3.1-flash-lite → 3-flash → 3.1-pro, độ trễ ~700ms, lưu API Key bền vững trên ổ /data dùng chung toàn hệ thống.',
      accent: C.cyan,
    });
    addFeatureBulletCard(s, {
      x: 0.55,
      y: 2.66,
      w: 4.55,
      h: 1.28,
      title: '⚡ Tab "Sai Việc Thật" (6 Công Cụ Thực Thi)',
      desc: 'Nói/gõ tiếng Việt → AI tự nhập kho thật, tạo đơn + VietQR, bắn báo cáo Zalo, khởi chạy dựng Video AI có MC hoặc đối soát sổ quỹ.',
      accent: C.amber,
    });
    addFeatureBulletCard(s, {
      x: 0.55,
      y: 4.08,
      w: 4.55,
      h: 1.28,
      title: '🎙️ Tab "Họp Mic 3D" Đối Đáp Giọng Nói',
      desc: 'Chủ tịch bấm Micro nói câu hỏi kinh doanh → @CEO, @CFO, @CMO, @Sales vào phòng họp 3D và thay phiên trả lời theo số liệu DB thật.',
      accent: C.fuchsia,
    });
    addFeatureBulletCard(s, {
      x: 0.55,
      y: 5.5,
      w: 4.55,
      h: 1.05,
      title: '📚 Trích Nguồn RAG Trực Tiếp',
      desc: 'Mọi câu trả lời tự gắn thẻ [Nguồn: Tên_Tài_Liệu] từ Kho Tri Thức nội bộ, cam kết đúng giá & chính sách.',
      accent: C.emerald,
    });

    addFramedScreenshot(s, '03_ai_brain_hud.png', {
      x: 5.35,
      y: 1.3,
      w: 7.42,
      h: 5.15,
      borderColor: C.amber,
      caption: 'Trung tâm AI Brain nổi ngay trên màn hình 3D với chế độ Sai việc thật & Micro tiếng Việt',
    });
  }

  // =========================================================================
  // SLIDE 6: BUSINESS OS — POS BÁN HÀNG, KHO & TÀI CHÍNH
  // =========================================================================
  {
    const s = pptx.addSlide();
    decorateSlide(s, 6, TOTAL, '05 · HỆ ĐIỀU HÀNH DOANH NGHIỆP (BUSINESS OS)');
    s.addText('Quản Trị Toàn Diện: POS · Kho · CRM · Tài Chính · Nhân Sự', {
      x: 0.55,
      y: 0.55,
      w: 12,
      h: 0.55,
      fontFace: FONT,
      fontSize: 23.5,
      bold: true,
      color: C.white,
    });

    addFramedScreenshot(s, '04_pos_sales_os.png', {
      x: 0.55,
      y: 1.3,
      w: 7.55,
      h: 5.15,
      borderColor: C.emerald,
      caption: 'Tab 1 Bán Hàng & Kho: POS cảm ứng, ảnh sản phẩm, mã giảm giá, VietQR & tự động chốt đơn',
    });

    addFeatureBulletCard(s, {
      x: 8.35,
      y: 1.3,
      w: 4.43,
      h: 1.18,
      title: '🛒 POS & Kho Thông Minh',
      desc: 'Quét SKU nhanh, áp Voucher (CLAW10 / VIP500K), thanh toán VietQR tự động, lịch sử giao vận & tự nhập hàng khi tồn thấp.',
      accent: C.emerald,
    });
    addFeatureBulletCard(s, {
      x: 8.35,
      y: 2.62,
      w: 4.43,
      h: 1.18,
      title: '🤝 CRM & Hộp Thư Đa Kênh',
      desc: 'Quản lý phễu khách hàng, công nợ, Webhook Facebook / Zalo OA & AI @CS tự động tư vấn chốt đơn từ kho thật.',
      accent: C.cyan,
    });
    addFeatureBulletCard(s, {
      x: 8.35,
      y: 3.94,
      w: 4.43,
      h: 1.18,
      title: '💰 Sổ Quỹ & Xuất Excel 4 Sheet / PDF',
      desc: 'Tự ghi phiếu thu khi SePay báo tiền về, tính lương KPI, xuất báo cáo ngày .XLSX chuẩn font tiếng Việt chỉ 1 chạm.',
      accent: C.amber,
    });
    addFeatureBulletCard(s, {
      x: 8.35,
      y: 5.26,
      w: 4.43,
      h: 1.18,
      title: '🛡️ RBAC Phân Quyền & Backup 1-Click',
      desc: 'Bảo mật JWT cho Chủ tịch / Kế toán / Sales / Tech, giám sát 5 dịch vụ 24/7 và sao lưu/khôi phục JSON tức thì.',
      accent: C.fuchsia,
    });
  }

  // =========================================================================
  // SLIDE 7: AI VIDEO STUDIO PRO (MC KHỚP LỜI & STUDIO PRO)
  // =========================================================================
  {
    const s = pptx.addSlide();
    decorateSlide(s, 7, TOTAL, '06 · TRUYỀN THÔNG & SẢN XUẤT VIDEO AI');
    s.addText('AI Video Studio Pro: Ghép MC Khớp Lời & Xuất .MP4 1-Click', {
      x: 0.55,
      y: 0.55,
      w: 12,
      h: 0.55,
      fontFace: FONT,
      fontSize: 23.5,
      bold: true,
      color: C.white,
    });

    addFeatureBulletCard(s, {
      x: 0.55,
      y: 1.3,
      w: 4.55,
      h: 1.22,
      title: '👤 MC Người Thật Khớp Giọng & Hình',
      desc: 'Lưu ảnh MC bền vững trên /data, tự động chọn MC + đồng bộ giọng Nam Minh / Hoài My và hiển thị 5 cột sóng âm Voice Equalizer.',
      accent: C.emerald,
    });
    addFeatureBulletCard(s, {
      x: 0.55,
      y: 2.66,
      w: 4.55,
      h: 1.22,
      title: '🎬 3 Bố Cục Quảng Cáo & Gemini Director',
      desc: 'A-Roll MC + SP PiP · Chia đôi SP/MC · MC Toàn khung. Gemini 3 tự viết kịch bản 5 cảnh, ghép ảnh HD + nhạc nền + phụ đề Karaoke.',
      accent: C.cyan,
    });
    addFeatureBulletCard(s, {
      x: 0.55,
      y: 4.02,
      w: 4.55,
      h: 1.22,
      title: '👄 Studio Pro: Lip-Sync & Voice Clone',
      desc: 'Hỗ trợ gắn Key Fal.ai SadTalker nhép miệng thật & ElevenLabs nhái giọng nói thật, luôn có tầng FFmpeg miễn phí dự phòng.',
      accent: C.fuchsia,
    });
    addFeatureBulletCard(s, {
      x: 0.55,
      y: 5.38,
      w: 4.55,
      h: 1.15,
      title: '⏰ Tự Quay Hằng Ngày 09:00 & Duyệt Zalo',
      desc: 'Tự chọn sản phẩm tồn cao, dựng video .MP4 chuẩn Faststart HTTPS (~43s) và bắn link duyệt đăng về Zalo & /mobile.',
      accent: C.amber,
    });

    addFramedScreenshot(s, '05_ai_video_studio.png', {
      x: 5.35,
      y: 1.3,
      w: 7.42,
      h: 5.15,
      borderColor: C.fuchsia,
      caption: 'Tab 3 AI Video Studio Pro: Đạo diễn Gemini 3, Ảnh MC đã lưu, Studio Pro & Khung xem trước 9:16',
    });
  }

  // =========================================================================
  // SLIDE 8: KHO TRI THỨC NỘI BỘ RAG (COMPANY KNOWLEDGE BRAIN)
  // =========================================================================
  {
    const s = pptx.addSlide();
    decorateSlide(s, 8, TOTAL, '07 · PHÂN HỆ CHUYÊN SÂU — RAG KNOWLEDGE BRAIN');
    s.addText('Kho Tri Thức Nội Bộ RAG: AI Thuộc Lòng Tài Liệu Công Ty', {
      x: 0.55,
      y: 0.55,
      w: 12,
      h: 0.55,
      fontFace: FONT,
      fontSize: 23.5,
      bold: true,
      color: C.white,
    });

    addFramedScreenshot(s, '06_knowledge_rag.png', {
      x: 0.55,
      y: 1.3,
      w: 7.55,
      h: 5.15,
      borderColor: C.cyan,
      caption: 'Tab 7 Kho Tri Thức RAG: Tải tài liệu PDF/MD/CSV, lập chỉ mục chunks & kiểm thử truy xuất trích nguồn',
    });

    addFeatureBulletCard(s, {
      x: 8.35,
      y: 1.3,
      w: 4.43,
      h: 1.22,
      title: '📄 Nạp Tài Liệu Thật Đa Định Dạng',
      desc: 'Tải lên .PDF, .TXT, .MD, .CSV, .JSON hoặc dán trực tiếp bảng giá, chính sách bảo hành, hợp đồng mẫu, SOP lưu bền vững /data/rag_kb.',
      accent: C.cyan,
    });
    addFeatureBulletCard(s, {
      x: 8.35,
      y: 2.66,
      w: 4.43,
      h: 1.22,
      title: '⚡ Truy Xuất Hybrid BM25 + Bigram (<2ms)',
      desc: 'Tự động chuẩn hóa dấu tiếng Việt, chia đoạn ngữ nghĩa chồng lấn và chấm điểm độ khớp từng chunk không cần vector DB nặng.',
      accent: C.emerald,
    });
    addFeatureBulletCard(s, {
      x: 8.35,
      y: 4.02,
      w: 4.43,
      h: 1.22,
      title: '🔗 Phủ Khắp 4 Kênh AI Cùng Lúc',
      desc: 'Đồng bộ tự động vào 60 AI Agents (AI Brain), Chatbot khách hàng /shop, Bot Zalo Thảo Nhyw và bước soạn hợp đồng Workflow.',
      accent: C.amber,
    });
    addFeatureBulletCard(s, {
      x: 8.35,
      y: 5.38,
      w: 4.43,
      h: 1.08,
      title: '✅ Chống AI Bịa Thông Số (Trích Nguồn)',
      desc: 'Mọi câu trả lời chính sách đều đính kèm chính xác [Nguồn: BangGia_ChietKhau_CLAW3D_2026.md].',
      accent: C.fuchsia,
    });
  }

  // =========================================================================
  // SLIDE 9: TRÌNH DỰNG DÂY CHUYỀN TỰ ĐỘNG HÓA ĐA AGENT (WORKFLOW ENGINE)
  // =========================================================================
  {
    const s = pptx.addSlide();
    decorateSlide(s, 9, TOTAL, '08 · PHÂN HỆ CHUYÊN SÂU — AI WORKFLOW ENGINE');
    s.addText('Dây Chuyền Tự Động Hóa Đa Agent (n8n-Style + 3D Handoff)', {
      x: 0.55,
      y: 0.55,
      w: 12,
      h: 0.55,
      fontFace: FONT,
      fontSize: 23,
      bold: true,
      color: C.white,
    });

    addFeatureBulletCard(s, {
      x: 0.55,
      y: 1.3,
      w: 4.55,
      h: 1.22,
      title: '⚡ Kích Hoạt Theo Sự Kiện Thật',
      desc: 'Tự chạy khi có Đơn hàng mới (/shop), Tiền về SePay, Tồn kho chạm ngưỡng <= 5, theo lịch 08:30 hằng ngày hoặc bấm Chạy thử.',
      accent: C.amber,
    });
    addFeatureBulletCard(s, {
      x: 0.55,
      y: 2.66,
      w: 4.55,
      h: 1.22,
      title: '🔗 8 Loại Node Đa Phòng Ban',
      desc: '@Warehouse giữ/nhập kho · @Legal soạn hợp đồng RAG · @CFO tạo VietQR cọc · @VideoEditor dựng Video MC · @Secretary báo Zalo.',
      accent: C.cyan,
    });
    addFeatureBulletCard(s, {
      x: 0.55,
      y: 4.02,
      w: 4.55,
      h: 1.22,
      title: '🏢 Đồng Bộ Diễn Hoạt Trên Tòa Nhà 3D',
      desc: 'Mỗi bước hoàn thành phát sự kiện WORKFLOW_STEP_EVENT qua WebSocket để nhân vật 3D trình bày & bàn giao trực quan.',
      accent: C.emerald,
    });
    addFeatureBulletCard(s, {
      x: 0.55,
      y: 5.38,
      w: 4.55,
      h: 1.15,
      title: '⏱️ Đo Thời Gian & Nhật Ký Từng Bước',
      desc: 'Kiểm thử thực tế trên Railway: chuỗi VIP 5 bước hoàn tất trong 615ms kèm kết quả AI & link VietQR cọc 50%.',
      accent: C.fuchsia,
    });

    addFramedScreenshot(s, '07_workflow_engine.png', {
      x: 5.35,
      y: 1.3,
      w: 7.42,
      h: 5.15,
      borderColor: C.amber,
      caption: 'Trình dựng & chạy Workflow Đa Agent: 4 luồng dựng sẵn, nút tạo luồng tùy chỉnh & Nhật ký chạy',
    });
  }

  // =========================================================================
  // SLIDE 10: TRANG BÁN HÀNG /SHOP + AI TƯ VẤN + TRA CỨU /TRACK
  // =========================================================================
  {
    const s = pptx.addSlide();
    decorateSlide(s, 10, TOTAL, '09 · THƯƠNG MẠI ĐIỆN TỬ & CHĂM SÓC KHÁCH HÀNG');
    s.addText('Cửa Hàng Công Khai /shop · AI Tư Vấn 24/7 & Tra Cứu /track', {
      x: 0.55,
      y: 0.55,
      w: 12,
      h: 0.55,
      fontFace: FONT,
      fontSize: 23,
      bold: true,
      color: C.white,
    });

    addFramedScreenshot(s, '08_public_shop_ai.png', {
      x: 0.55,
      y: 1.3,
      w: 7.55,
      h: 5.15,
      borderColor: C.emerald,
      caption: 'Trang /shop công khai kèm bong bóng Trợ lý AI Tư vấn 24/7 đọc tồn kho & gợi ý sản phẩm trực tiếp',
    });

    addFeatureBulletCard(s, {
      x: 8.35,
      y: 1.3,
      w: 4.43,
      h: 1.22,
      title: '🤖 Chatbot AI Tư Vấn & Bỏ Giỏ 1-Click',
      desc: 'Nối Gemini 3 + tồn kho thật + Kho Tri Thức RAG; khách hỏi giá/bảo hành là AI gợi ý đúng mã còn hàng kèm nút "+ Giỏ".',
      accent: C.emerald,
    });
    addFeatureBulletCard(s, {
      x: 8.35,
      y: 2.66,
      w: 4.43,
      h: 1.22,
      title: '🚚 Tính Phí Ship GHN/GHTK Tự Động',
      desc: 'Miễn phí kích hoạt phần mềm số & đơn từ 5 triệu; nội thành HN/HCM/ĐN 25.000đ, liên tỉnh 38.000đ.',
      accent: C.cyan,
    });
    addFeatureBulletCard(s, {
      x: 8.35,
      y: 4.02,
      w: 4.43,
      h: 1.22,
      title: '🔍 Trang Tra Cứu Đơn Hàng (/track)',
      desc: 'Khách nhập Mã đơn (ORD-...) hoặc SĐT để xem tiến trình 4 bước giao vận và quét lại mã VietQR nếu chưa thanh toán.',
      accent: C.amber,
    });
    addFeatureBulletCard(s, {
      x: 8.35,
      y: 5.38,
      w: 4.43,
      h: 1.08,
      title: '💸 VietQR Tự Xác Nhận Sau 3 Giây',
      desc: 'Tự lắng nghe Webhook SePay/Casso, chuyển trạng thái ĐÃ THANH TOÁN, trừ kho và báo Zalo tức thì.',
      accent: C.fuchsia,
    });
  }

  // =========================================================================
  // SLIDE 11: MOBILE EXECUTIVE PWA (/MOBILE) & BOT ZALO 24/7
  // =========================================================================
  {
    const s = pptx.addSlide();
    decorateSlide(s, 11, TOTAL, '10 · ĐIỀU HÀNH DI ĐỘNG & BOT ZALO TỰ ĐỘNG');
    s.addText('Mobile Executive PWA (/mobile) & Trợ Lý Bot Zalo Thảo Nhyw', {
      x: 0.55,
      y: 0.55,
      w: 12,
      h: 0.55,
      fontFace: FONT,
      fontSize: 23,
      bold: true,
      color: C.white,
    });

    // Left 2x2 feature cards
    addFeatureBulletCard(s, {
      x: 0.55,
      y: 1.35,
      w: 7.4,
      h: 1.18,
      title: '📱 Ứng Dụng PWA Cài Thẳng Lên Điện Thoại (/mobile)',
      desc: 'Xem nhanh 4 chỉ số KPI (Doanh thu, Lợi nhuận, Đơn hàng, Tiến độ 4 tầng), giao việc cho 60 AI Agents, kiểm kho & tải Excel mọi lúc mọi nơi.',
      accent: C.cyan,
    });
    addFeatureBulletCard(s, {
      x: 0.55,
      y: 2.68,
      w: 7.4,
      h: 1.18,
      title: '🔔 Thông Báo Đẩy Web Push & Duyệt Video 1 Chạm',
      desc: 'Tự động quét đơn hàng mới & cảnh báo tồn thấp mỗi 15 giây, bắn thông báo trực tiếp lên màn hình điện thoại và cho phép duyệt Video AI ngay.',
      accent: C.emerald,
    });
    addFeatureBulletCard(s, {
      x: 0.55,
      y: 4.01,
      w: 7.4,
      h: 1.18,
      title: '💬 Bot Zalo Thảo Nhyw Chạy 24/7 Trên Cloud',
      desc: 'Tự động gửi báo cáo tổng kết ngày kèm thẻ ảnh KPI, cảnh báo sự cố phần cứng P0, báo Ting-Ting khi tiền về ngân hàng và nhắc lịch họp trước 15 phút.',
      accent: C.amber,
    });
    addFeatureBulletCard(s, {
      x: 0.55,
      y: 5.34,
      w: 7.4,
      h: 1.18,
      title: '🗣️ Điều Hành Công Ty Qua Tin Nhắn Zalo',
      desc: 'Chủ tịch nhắn hỏi trực tiếp Bot Zalo → Bot kết hợp Gemini 3 + Kho Tri Thức RAG + Dữ liệu DB thật để trả lời chính xác trong vài giây.',
      accent: C.fuchsia,
    });

    // Right: Crisp Mobile Phone Framed Screenshot
    addFramedScreenshot(s, '09_mobile_pwa.png', {
      x: 8.55,
      y: 1.25,
      w: 3.65,
      h: 5.3,
      borderColor: C.cyan,
      caption: 'Giao diện thực tế /mobile PWA',
    });
  }

  // =========================================================================
  // SLIDE 12: TRIỂN KHAI CLOUD 24/7, KẾT QUẢ & KẾT LUẬN
  // =========================================================================
  {
    const s = pptx.addSlide();
    decorateSlide(s, 12, TOTAL, '11 · TRIỂN KHAI THỰC TẾ & LỘ TRÌNH MỞ RỘNG');
    s.addText('Sẵn Sàng Vận Hành Thực Tế 24/7 & Định Hướng Phát Triển', {
      x: 0.55,
      y: 0.55,
      w: 12,
      h: 0.55,
      fontFace: FONT,
      fontSize: 24,
      bold: true,
      color: C.white,
    });

    // 4 Live Proof KPIs
    addKpiPill(s, { x: 0.55, y: 1.35, w: 2.9, h: 1.0, value: '100% Live', label: 'Cloud Railway 24/7 + Volume /data', accent: C.emerald });
    addKpiPill(s, { x: 3.65, y: 1.35, w: 2.9, h: 1.0, value: '60 FPS', label: 'Tối ưu giảm 85% Draw Calls', accent: C.cyan });
    addKpiPill(s, { x: 6.75, y: 1.35, w: 2.9, h: 1.0, value: '615 ms', label: 'Workflow VIP 5 bước AI + VietQR', accent: C.amber });
    addKpiPill(s, { x: 9.85, y: 1.35, w: 2.93, h: 1.0, value: 'CI/CD', label: 'GitHub Actions tự kiểm tra build', accent: C.fuchsia });

    // Left: Live Links Card
    s.addShape('roundRect', {
      x: 0.55,
      y: 2.65,
      w: 6.0,
      h: 3.1,
      fill: { color: C.bgCard },
      line: { color: C.cyan, width: 1.2 },
      rectRadius: 0.14,
    });
    s.addText('🌐 Địa Chỉ Trải Nghiệm Trực Tiếp (Production)', {
      x: 0.8,
      y: 2.85,
      w: 5.5,
      h: 0.36,
      fontFace: FONT,
      fontSize: 13.5,
      bold: true,
      color: C.cyan,
    });
    s.addText(
      [
        { text: '🏢 Tòa nhà 3D & Business OS:\n', options: { bold: true, color: C.white } },
        { text: '   https://claw3d-app-production.up.railway.app\n', options: { color: C.cyan } },
        { text: '🛍️ Cửa hàng công khai & Tra cứu đơn:\n', options: { bold: true, color: C.white } },
        { text: '   https://claw3d-app-production.up.railway.app/shop  |  /track\n', options: { color: C.emerald } },
        { text: '📱 App điều hành di động PWA:\n', options: { bold: true, color: C.white } },
        { text: '   https://claw3d-app-production.up.railway.app/mobile\n', options: { color: C.amber } },
        { text: '💻 Mã nguồn & CI/CD GitHub:\n', options: { bold: true, color: C.white } },
        { text: '   https://github.com/Vuong2006-210/claw3d-corp-tower', options: { color: C.fuchsia } },
      ],
      { x: 0.8, y: 3.3, w: 5.55, h: 2.3, fontFace: FONT, fontSize: 10.5, lineSpacingMultiple: 1.35 }
    );

    // Right: Roadmap Card
    s.addShape('roundRect', {
      x: 6.78,
      y: 2.65,
      w: 6.0,
      h: 3.1,
      fill: { color: C.bgCard },
      line: { color: C.emerald, width: 1.2 },
      rectRadius: 0.14,
    });
    s.addText('🚀 Lộ Trình Mở Rộng Thương Mại (Phase Next)', {
      x: 7.03,
      y: 2.85,
      w: 5.5,
      h: 0.36,
      fontFace: FONT,
      fontSize: 13.5,
      bold: true,
      color: C.emerald,
    });
    s.addText(
      [
        { text: '1. War-Room Tranh Biện Chiến Lược (What-If Simulator):\n', options: { bold: true, color: C.white } },
        { text: '   Mô phỏng P&L 6 tháng trước khi ra quyết định giá/ngân sách.\n', options: { color: C.slate } },
        { text: '2. ERP Kho Chuyên Sâu (Combo/BOM · Serial Bảo hành · NCC):\n', options: { bold: true, color: C.white } },
        { text: '   Quản lý lô hàng, tự sinh phiếu bảo hành điện tử theo Serial.\n', options: { color: C.slate } },
        { text: '3. Smart FinOps (VAT · Điểm hòa vốn · Nhắc nợ tự động):\n', options: { bold: true, color: C.white } },
        { text: '   Tính hoa hồng tự động theo từng đơn VietQR thực thu.\n', options: { color: C.slate } },
        { text: '4. Multi-Tenant SaaS:\n', options: { bold: true, color: C.white } },
        { text: '   Cho phép mỗi doanh nghiệp tạo 1 tòa nhà 3D riêng theo gói tháng.', options: { color: C.slate } },
      ],
      { x: 7.03, y: 3.3, w: 5.55, h: 2.35, fontFace: FONT, fontSize: 10.2, lineSpacingMultiple: 1.28 }
    );

    // Thank You Banner
    s.addShape('roundRect', {
      x: 0.55,
      y: 6.0,
      w: 12.23,
      h: 0.85,
      fill: { color: '0E293B' },
      line: { color: C.cyan, width: 1.2 },
      rectRadius: 0.14,
    });
    s.addText('XIN CẢM ƠN ĐÃ THEO DÕI!  ·  CLAW3D CORP TOWER  —  SẴN SÀNG DEMO TRỰC TIẾP & Q&A', {
      x: 0.7,
      y: 6.22,
      w: 11.9,
      h: 0.42,
      fontFace: FONT,
      fontSize: 14,
      bold: true,
      color: C.white,
      align: 'center',
    });
  }

  await pptx.writeFile({ fileName: OUTPUT_PPTX });
  const stat = fs.statSync(OUTPUT_PPTX);
  console.log(`[PPTX] GENERATED SUCCESSFULLY: ${OUTPUT_PPTX} (${(stat.size / 1024 / 1024).toFixed(2)} MB, ${TOTAL} slides)`);
}

buildDeck().catch((err) => {
  console.error('[PPTX] FAILED:', err);
  process.exit(1);
});
