import { buildDailyReportSummary } from './exportDailyExcel';

function escHtml(raw: string | number | undefined | null): string {
  return String(raw ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function fmtVnd(n: number): string {
  return `${Math.round(Number(n) || 0).toLocaleString('vi-VN')} đ`;
}

/**
 * Generates a print-ready, multi-section Executive PDF Report Deck (Vietnamese typography + inline SVG charts).
 * Opens a clean print dialog (Save as PDF in Edge/Chrome) AND falls back to downloading an HTML Executive Deck if popup is blocked.
 */
export function exportExecutivePdfDeck(): { ok: boolean; fileName: string; mode: 'print' | 'download' } {
  const s = buildDailyReportSummary();
  const { kpis } = s;
  const fileName = `CLAW3D-Executive-Report-${s.dateSlug}.html`;
  const taskPct = kpis.tasksTotal > 0 ? Math.round((kpis.tasksDone / kpis.tasksTotal) * 100) : 100;

  // Build inline SVG horizontal bar chart of department performance
  const topDepts = s.departments.slice(0, 10);
  const svgHeight = Math.max(180, topDepts.length * 30 + 24);
  const deptBarsSvg = topDepts
    .map((d, idx) => {
      const y = 14 + idx * 30;
      const pct = d.tasksTotal > 0 ? Math.round((d.tasksDone / d.tasksTotal) * 100) : 90;
      const barW = Math.max(12, Math.round((340 * Math.min(100, pct)) / 100));
      return `
        <text x="0" y="${y + 13}" fill="#1E293B" font-size="11" font-weight="600">${escHtml(d.department.slice(0, 26))}</text>
        <rect x="195" y="${y + 2}" width="340" height="14" rx="4" fill="#E2E8F0"/>
        <rect x="195" y="${y + 2}" width="${barW}" height="14" rx="4" fill="${escHtml(d.color || '#06B6D4')}"/>
        <text x="546" y="${y + 13}" fill="#0F172A" font-size="11" font-weight="700">${pct}% (${d.headcount} NV)</text>
      `;
    })
    .join('');

  const html = `<!doctype html>
<html lang="vi">
<head>
  <meta charset="utf-8" />
  <title>Báo Cáo Điều Hành ${escHtml(s.dateDisplay)} — ${escHtml(s.companyName)}</title>
  <style>
    @page { size: A4; margin: 14mm; }
    * { box-sizing: border-box; }
    body { font-family: 'Segoe UI', Inter, Arial, sans-serif; color: #0F172A; background: #FFFFFF; margin: 0; padding: 24px; line-height: 1.45; }
    .header { background: linear-gradient(135deg, #0B1120 0%, #1E293B 100%); color: #FFF; padding: 22px 26px; border-radius: 16px; display: flex; justify-content: space-between; align-items: center; }
    .header h1 { margin: 0; font-size: 20px; letter-spacing: 0.3px; }
    .header p { margin: 4px 0 0; font-size: 12px; color: #94A3B8; }
    .badge { background: rgba(6,182,212,0.2); border: 1px solid #38BDF8; color: #7DD3FC; padding: 6px 12px; border-radius: 999px; font-size: 11px; font-weight: 800; }
    .grid4 { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; margin-top: 18px; }
    .card { border: 1px solid #E2E8F0; border-top: 4px solid #06B6D4; border-radius: 12px; padding: 12px 14px; background: #F8FAFC; }
    .card.green { border-top-color: #10B981; }
    .card.violet { border-top-color: #8B5CF6; }
    .card.amber { border-top-color: #F59E0B; }
    .card .lbl { font-size: 10px; font-weight: 700; color: #64748B; text-transform: uppercase; }
    .card .val { font-size: 17px; font-weight: 900; color: #0F172A; margin-top: 4px; }
    .card .sub { font-size: 10.5px; color: #475569; margin-top: 3px; }
    h2 { font-size: 14px; color: #0B1120; margin: 22px 0 10px; padding-bottom: 5px; border-bottom: 2px solid #E2E8F0; }
    table { width: 100%; border-collapse: collapse; font-size: 11px; }
    th, td { border: 1px solid #E2E8F0; padding: 7px 9px; text-align: left; }
    th { background: #F1F5F9; font-weight: 800; color: #334155; }
    .num { text-align: right; font-family: Consolas, monospace; font-weight: 700; }
    .footer { margin-top: 24px; padding-top: 10px; border-top: 1px solid #CBD5E1; font-size: 10px; color: #64748B; display: flex; justify-content: space-between; }
    @media print { body { padding: 0; } .no-print { display: none; } }
  </style>
</head>
<body>
  <div class="no-print" style="margin-bottom:14px; display:flex; justify-content:flex-end; gap:8px;">
    <button onclick="window.print()" style="background:#0068FF;color:#fff;border:none;padding:9px 16px;border-radius:10px;font-weight:800;cursor:pointer;">🖨️ Lưu file PDF / In báo cáo</button>
  </div>
  <div class="header">
    <div>
      <h1>BÁO CÁO ĐIỀU HÀNH TẬP ĐOÀN — ${escHtml(s.companyName)}</h1>
      <p>Ngày ${escHtml(s.dateDisplay)} · Xuất lúc ${escHtml(s.generatedAt)} · 4 Tầng · 15 Phòng ban · ${kpis.activeStaffCount} AI Agents</p>
    </div>
    <div class="badge">CLAW3D EXECUTIVE DECK</div>
  </div>

  <div class="grid4">
    <div class="card green">
      <div class="lbl">Doanh thu ngày</div>
      <div class="val">${escHtml(fmtVnd(kpis.totalRevenue))}</div>
      <div class="sub">Lãi ròng: ${escHtml(fmtVnd(kpis.netProfit))}</div>
    </div>
    <div class="card violet">
      <div class="lbl">Chi phí & Công nợ</div>
      <div class="val">${escHtml(fmtVnd(kpis.totalExpense))}</div>
      <div class="sub">Phải thu: ${escHtml(fmtVnd(kpis.outstandingDebt))}</div>
    </div>
    <div class="card">
      <div class="lbl">Đơn hàng & CRM</div>
      <div class="val">${kpis.totalOrders} đơn</div>
      <div class="sub">Khách CRM: ${kpis.newCustomers} · Video AI: ${kpis.videosProduced}</div>
    </div>
    <div class="card amber">
      <div class="lbl">Hiệu suất 60 AI Agents</div>
      <div class="val">${taskPct}% (${kpis.tasksDone}/${kpis.tasksTotal})</div>
      <div class="sub">Tech Uptime: ${kpis.uptimePct}% · P0 xử lý: ${kpis.p0Resolved}</div>
    </div>
  </div>

  <h2>1. Biểu đồ hiệu suất các phòng ban (4 Tầng)</h2>
  <svg width="100%" viewBox="0 0 650 ${svgHeight}" xmlns="http://www.w3.org/2000/svg">
    ${deptBarsSvg}
  </svg>

  <h2>2. Đơn hàng nổi bật trong ngày (${s.orderRows.length} đơn)</h2>
  <table>
    <thead>
      <tr><th>Mã đơn</th><th>Nguồn</th><th>Khách hàng</th><th class="num">Tổng tiền</th><th class="num">Còn nợ</th><th>Giao vận</th></tr>
    </thead>
    <tbody>
      ${s.orderRows
        .slice(0, 10)
        .map(
          (o) =>
            `<tr><td><b>${escHtml(o.id)}</b></td><td>${escHtml(o.source)}</td><td>${escHtml(o.customerName)}</td><td class="num">${escHtml(fmtVnd(o.total))}</td><td class="num">${escHtml(fmtVnd(o.debt))}</td><td>${escHtml(o.shippingStatus)}</td></tr>`
        )
        .join('')}
    </tbody>
  </table>

  <h2>3. Đầu việc trọng tâm đã & đang thực thi</h2>
  <table>
    <thead>
      <tr><th>Mã</th><th>Nhân sự</th><th>Phòng ban</th><th>Nội dung công việc</th><th>Ưu tiên</th><th>Trạng thái</th></tr>
    </thead>
    <tbody>
      ${s.workRows
        .slice(0, 12)
        .map(
          (w) =>
            `<tr><td>${escHtml(w.code)}</td><td><b>${escHtml(w.role)}</b></td><td>${escHtml(w.department)}</td><td>${escHtml(w.content)}</td><td>${escHtml(w.priority)}</td><td>${escHtml(w.status)}</td></tr>`
        )
        .join('')}
    </tbody>
  </table>

  <div class="footer">
    <span>Hệ điều hành Doanh nghiệp AI 3D — ${escHtml(s.companyName)}</span>
    <span>Tự động tổng hợp bởi Bot Thảo Nhyw & CLAW3D Business OS</span>
  </div>
</body>
</html>`;

  const win = window.open('', '_blank', 'width=980,height=780');
  if (win) {
    win.document.open();
    win.document.write(html);
    win.document.close();
    win.focus();
    window.setTimeout(() => {
      try {
        win.print();
      } catch {
        // user can press the Print/PDF button inside the tab
      }
    }, 350);
    return { ok: true, fileName, mode: 'print' };
  }

  // Fallback download if popup blocked
  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 5000);
  return { ok: true, fileName, mode: 'download' };
}
