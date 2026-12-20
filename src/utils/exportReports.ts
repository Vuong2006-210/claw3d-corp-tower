import {
  calcStaffNetSalary,
  CashEntry,
  CompanyProfile,
  CustomerItem,
  SalesOrder,
  StaffPayroll,
} from '../store/businessStore';

const fmtVND = (n: number) => `${Math.round(n).toLocaleString('vi-VN')} đ`;

function downloadUTF8CSV(filename: string, headers: string[], rows: (string | number)[][]) {
  const escapeCell = (val: string | number) => {
    const str = String(val ?? '');
    if (/[",\n\r]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const csvBody = [headers.map(escapeCell).join(','), ...rows.map((r) => r.map(escapeCell).join(','))].join('\r\n');
  // Prepend UTF-8 BOM (\uFEFF) so Microsoft Excel opens Vietnamese accents cleanly
  const blob = new Blob(['\uFEFF' + csvBody], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Tab 4: Xuất Sổ Quỹ Thu Chi (.CSV chuẩn UTF-8 BOM cho Excel)
 */
export function exportCashbookCSV(cashbook: CashEntry[], openingCash: number) {
  const totalThu = cashbook.filter((c) => c.type === 'THU').reduce((s, c) => s + c.amount, 0);
  const totalChi = cashbook.filter((c) => c.type === 'CHI').reduce((s, c) => s + c.amount, 0);
  const closingCash = openingCash + totalThu - totalChi;

  const headers = ['Mã phiếu', 'Loại', 'Ngày/Giờ', 'Hạng mục', 'Diễn giải', 'Số tiền (VNĐ)'];
  const rows: (string | number)[][] = [
    ['TON-DAU-KY', 'THU', '-', 'Số dư đầu kỳ', 'Tồn quỹ đầu kỳ', openingCash],
    ...cashbook.map((c) => [c.id, c.type, c.date, c.category, c.note, c.type === 'THU' ? c.amount : -c.amount]),
    ['TONG-KET', 'THU', '-', 'Tổng Thu', 'Tổng thu trong kỳ', totalThu],
    ['TONG-KET', 'CHI', '-', 'Tổng Chi', 'Tổng chi trong kỳ', -totalChi],
    ['TON-CUOI-KY', 'THU', '-', 'Tồn quỹ cuối kỳ', 'Số dư thực tế hiện có', closingCash],
  ];

  const dateTag = new Date().toISOString().slice(0, 10);
  downloadUTF8CSV(`SoQuy_CLAW3D_${dateTag}.csv`, headers, rows);
}

/**
 * Tab 5: Xuất Bảng Lương Nhân Sự (.CSV chuẩn UTF-8 BOM cho Excel)
 */
export function exportPayrollCSV(staff: StaffPayroll[]) {
  const headers = [
    'Mã Role',
    'Họ và Tên',
    'Chức vụ',
    'Phòng ban',
    'Công chuẩn (/26)',
    'Tăng ca (OT)',
    'Lương cơ bản (VNĐ)',
    'Tiền OT (VNĐ)',
    'Thưởng KPI (VNĐ)',
    'Phạt (VNĐ)',
    'Thực nhận (VNĐ)',
  ];

  let grandTotal = 0;
  const rows: (string | number)[][] = staff.map((st) => {
    const { basePart, otPay, net } = calcStaffNetSalary(st);
    grandTotal += net;
    return [
      st.role,
      st.name,
      st.title,
      st.department,
      `${Math.min(26, st.workDays)}/26`,
      st.otDays || 0,
      basePart,
      otPay,
      st.kpiBonus || 0,
      st.penalty || 0,
      net,
    ];
  });
  rows.push(['TONG-CONG', `Tổng cộng (${staff.length} nhân sự)`, '', '', '', '', '', '', '', '', grandTotal]);

  const dateTag = new Date().toISOString().slice(0, 10);
  downloadUTF8CSV(`BangLuong_CLAW3D_${dateTag}.csv`, headers, rows);
}

/**
 * Tab 1: In Hóa Đơn / Xuất PDF chuẩn đẹp (window.print())
 */
export function printInvoicePDF(order: SalesOrder, profile: CompanyProfile) {
  const win = window.open('', '_blank', 'width=860,height=920');
  if (!win) {
    window.print();
    return;
  }

  const itemRows = order.items
    .map(
      (it, idx) => `
      <tr>
        <td style="text-align:center;">${idx + 1}</td>
        <td><strong>${it.name}</strong></td>
        <td style="text-align:center;">${it.qty}</td>
        <td style="text-align:right;">${fmtVND(it.price)}</td>
        <td style="text-align:right;"><strong>${fmtVND(it.price * it.qty)}</strong></td>
      </tr>`
    )
    .join('');

  win.document.write(`<!doctype html>
<html lang="vi">
<head>
  <meta charset="utf-8" />
  <title>Hóa Đơn ${order.id} - ${profile.name}</title>
  <style>
    body { font-family: 'Segoe UI', Arial, sans-serif; color: #0f172a; margin: 32px; background: #fff; }
    .header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 3px solid #10b981; padding-bottom: 16px; margin-bottom: 24px; }
    .brand { font-size: 22px; font-weight: 900; color: #059669; }
    .meta { text-align: right; font-size: 13px; color: #475569; }
    h1 { font-size: 20px; text-align: center; text-transform: uppercase; letter-spacing: 1px; margin: 0 0 18px; }
    .box { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 10px; padding: 14px 18px; margin-bottom: 18px; font-size: 13px; }
    table { width: 100%; border-collapse: collapse; margin-bottom: 20px; font-size: 13px; }
    th, td { border: 1px solid #cbd5e1; padding: 10px 12px; }
    th { background: #0f172a; color: #fff; text-align: left; }
    .totals { width: 340px; margin-left: auto; font-size: 14px; }
    .totals div { display: flex; justify-content: space-between; padding: 6px 0; border-bottom: 1px dashed #e2e8f0; }
    .grand { font-size: 17px; font-weight: 900; color: #059669; border-bottom: 2px solid #059669 !important; }
    .footer { margin-top: 48px; display: flex; justify-content: space-between; text-align: center; font-size: 13px; color: #475569; }
    @media print { .no-print { display: none; } }
  </style>
</head>
<body>
  <div class="header">
    <div>
      <div class="brand">${profile.name}</div>
      <div style="font-size:12px;color:#475569;margin-top:4px;">${profile.industry}</div>
    </div>
    <div class="meta">
      <div><strong>Mã chứng từ:</strong> ${order.id}</div>
      <div><strong>Loại:</strong> ${order.type}</div>
      <div><strong>Thời gian:</strong> ${order.createdAt}</div>
    </div>
  </div>
  <h1>${order.type === 'Báo giá' ? 'BẢNG BÁO GIÁ DỊCH VỤ & SẢN PHẨM' : 'HÓA ĐƠN BÁN HÀNG'}</h1>
  <div class="box">
    <div><strong>Khách hàng:</strong> ${order.customerName}</div>
    <div style="margin-top:4px;"><strong>Hình thức thanh toán:</strong> ${order.paymentMethod} ${order.discountPercent > 0 ? `· Chiết khấu ${order.discountPercent}%` : ''}</div>
  </div>
  <table>
    <thead>
      <tr>
        <th style="width:45px;text-align:center;">STT</th>
        <th>Tên hàng hóa / dịch vụ</th>
        <th style="width:70px;text-align:center;">SL</th>
        <th style="width:140px;text-align:right;">Đơn giá</th>
        <th style="width:150px;text-align:right;">Thành tiền</th>
      </tr>
    </thead>
    <tbody>${itemRows}</tbody>
  </table>
  <div class="totals">
    <div class="grand"><span>Tổng thanh toán:</span><span>${fmtVND(order.total)}</span></div>
    <div><span>Đã thanh toán:</span><span style="color:#0284c7;font-weight:700;">${fmtVND(order.paid)}</span></div>
    <div><span>Công nợ còn lại:</span><span style="color:#e11d48;font-weight:700;">${fmtVND(order.debt)}</span></div>
  </div>
  <div class="footer">
    <div><strong>Người mua hàng</strong><br/><span style="font-size:11px;">(Ký, ghi rõ họ tên)</span></div>
    <div><strong>Đại diện ${profile.name}</strong><br/><span style="font-size:11px;">Xác nhận tự động bởi @Sales & @CFO</span></div>
  </div>
  <script>window.onload = function(){ window.print(); };</script>
</body>
</html>`);
  win.document.close();
}

/**
 * Tab 4: Xuất Báo Cáo Tài Chính Tổng Hợp (PDF Print)
 */
export function printFinancialReportPDF(
  profile: CompanyProfile,
  cashbook: CashEntry[],
  customers: CustomerItem[],
  totalStockValue: number
) {
  const win = window.open('', '_blank', 'width=920,height=960');
  if (!win) {
    window.print();
    return;
  }

  const totalThu = cashbook.filter((c) => c.type === 'THU').reduce((s, c) => s + c.amount, 0);
  const totalChi = cashbook.filter((c) => c.type === 'CHI').reduce((s, c) => s + c.amount, 0);
  const netProfit = totalThu - totalChi;
  const closingCash = profile.openingCash + netProfit;
  const totalDebt = customers.reduce((s, c) => s + c.debt, 0);
  const debtors = customers.filter((c) => c.debt > 0);

  const cashRows = cashbook
    .slice(0, 25)
    .map(
      (c) => `
      <tr>
        <td>${c.id}</td>
        <td style="font-weight:700;color:${c.type === 'THU' ? '#059669' : '#e11d48'};">${c.type}</td>
        <td>${c.date}</td>
        <td>${c.category}</td>
        <td>${c.note}</td>
        <td style="text-align:right;font-weight:700;">${c.type === 'THU' ? '+' : '-'}${fmtVND(c.amount)}</td>
      </tr>`
    )
    .join('');

  const debtRows =
    debtors.length > 0
      ? debtors
          .map(
            (d) => `
          <tr>
            <td><strong>${d.name}</strong></td>
            <td>${d.company}</td>
            <td>${d.dueDate ?? '-'}</td>
            <td>${d.debtStatus ?? 'Quá hạn'}</td>
            <td style="text-align:right;color:#e11d48;font-weight:700;">${fmtVND(d.debt)}</td>
          </tr>`
          )
          .join('')
      : `<tr><td colspan="5" style="text-align:center;color:#059669;">Không còn công nợ phải thu!</td></tr>`;

  win.document.write(`<!doctype html>
<html lang="vi">
<head>
  <meta charset="utf-8" />
  <title>Báo Cáo Tài Chính - ${profile.name}</title>
  <style>
    body { font-family: 'Segoe UI', Arial, sans-serif; color: #0f172a; margin: 28px; }
    .top { display: flex; justify-content: space-between; border-bottom: 3px solid #ec4899; padding-bottom: 14px; margin-bottom: 20px; }
    .kpi-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; margin-bottom: 22px; }
    .kpi { border: 1px solid #cbd5e1; border-radius: 10px; padding: 12px; background: #f8fafc; }
    .kpi label { font-size: 11px; color: #64748b; text-transform: uppercase; display: block; }
    .kpi strong { font-size: 16px; display: block; margin-top: 4px; }
    h2 { font-size: 14px; text-transform: uppercase; color: #334155; margin: 20px 0 8px; }
    table { width: 100%; border-collapse: collapse; font-size: 12px; margin-bottom: 16px; }
    th, td { border: 1px solid #cbd5e1; padding: 8px 10px; }
    th { background: #0f172a; color: #fff; text-align: left; }
  </style>
</head>
<body>
  <div class="top">
    <div>
      <div style="font-size:20px;font-weight:900;color:#be185d;">${profile.name} — BÁO CÁO TÀI CHÍNH</div>
      <div style="font-size:12px;color:#475569;">${profile.industry} · Mục tiêu doanh thu: ${fmtVND(profile.revenueTarget)}</div>
    </div>
    <div style="text-align:right;font-size:12px;color:#475569;">
      <div>Ngày xuất: ${new Date().toLocaleDateString('vi-VN')}</div>
      <div>Phụ trách: @CFO (Phòng Tài chính)</div>
    </div>
  </div>

  <div class="kpi-grid">
    <div class="kpi"><label>Tổng Doanh Thu</label><strong style="color:#059669;">${fmtVND(totalThu)}</strong></div>
    <div class="kpi"><label>Tổng Chi Phí</label><strong style="color:#e11d48;">${fmtVND(totalChi)}</strong></div>
    <div class="kpi"><label>Lợi Nhuận Ròng</label><strong style="color:${netProfit >= 0 ? '#0284c7' : '#e11d48'};">${fmtVND(netProfit)}</strong></div>
    <div class="kpi"><label>Tồn Quỹ Thực Tế</label><strong>${fmtVND(closingCash)}</strong></div>
  </div>
  <div style="font-size:12px;margin-bottom:14px;color:#334155;">
    <strong>Giá trị tồn kho hiện tại:</strong> ${fmtVND(totalStockValue)} &nbsp;|&nbsp; <strong>Tổng công nợ phải thu:</strong> <span style="color:#e11d48;font-weight:700;">${fmtVND(totalDebt)}</span>
  </div>

  <h2>1. Danh sách Công nợ Phải thu</h2>
  <table>
    <thead><tr><th>Khách hàng</th><th>Công ty</th><th>Hạn thanh toán</th><th>Trạng thái</th><th style="text-align:right;">Số tiền nợ</th></tr></thead>
    <tbody>${debtRows}</tbody>
  </table>

  <h2>2. Sổ Quỹ Thu Chi Gần Nhất</h2>
  <table>
    <thead><tr><th>Mã</th><th>Loại</th><th>Thời gian</th><th>Hạng mục</th><th>Ghi chú</th><th style="text-align:right;">Số tiền</th></tr></thead>
    <tbody>${cashRows}</tbody>
  </table>

  <script>window.onload = function(){ window.print(); };</script>
</body>
</html>`);
  win.document.close();
}
