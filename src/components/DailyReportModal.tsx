import React, { useMemo, useState } from 'react';
import {
  Building2,
  CheckCircle2,
  Cpu,
  Download,
  FileSpreadsheet,
  Film,
  ShoppingCart,
  TrendingUp,
  Users,
  X,
} from 'lucide-react';
import { useOfficeStore } from '../store/officeStore';
import { useBusinessStore } from '../store/businessStore';
import {
  buildDailyReportSummary,
  exportDailyReportToExcel,
} from '../utils/exportDailyExcel';
import { audioManager } from '../engine/AudioManager';

type PreviewTab = 'OVERVIEW' | 'WORK' | 'FINANCE' | 'MKT_TECH';

const fmtVND = (v: number) => `${Math.round(v).toLocaleString('vi-VN')} đ`;

export const DailyReportModal: React.FC = () => {
  const showDailyReport = useOfficeStore((s) => s.showDailyReport);
  const closeDailyReport = useOfficeStore((s) => s.closeDailyReport);
  const addNotification = useOfficeStore((s) => s.addNotification);
  const kanban = useOfficeStore((s) => s.kanban);
  const officeChat = useOfficeStore((s) => s.officeChat);
  const agentVitals = useOfficeStore((s) => s.agentVitals);

  // Subscribe to business data so preview updates live
  const orders = useBusinessStore((s) => s.orders);
  const cashbook = useBusinessStore((s) => s.cashbook);
  const customers = useBusinessStore((s) => s.customers);
  const marketingVideos = useBusinessStore((s) => s.marketingVideos);
  const techTickets = useBusinessStore((s) => s.techTickets);
  const staff = useBusinessStore((s) => s.staff);

  const [tab, setTab] = useState<PreviewTab>('OVERVIEW');
  const [downloadedFile, setDownloadedFile] = useState<string | null>(null);

  const summary = useMemo(
    () => buildDailyReportSummary(),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [showDailyReport, orders, cashbook, customers, marketingVideos, techTickets, staff, kanban, officeChat, agentVitals]
  );

  if (!showDailyReport) return null;

  const { kpis } = summary;

  const handleDownload = () => {
    const res = exportDailyReportToExcel();
    setDownloadedFile(res.fileName);
    audioManager.playCashRegister();
    addNotification('success', `📊 Đã tải thành công file Excel 4 sheet: ${res.fileName}`);
  };

  return (
    <div className="pointer-events-auto fixed inset-0 bg-slate-950/75 backdrop-blur-md z-[70] flex items-center justify-center p-3 md:p-5">
      <div className="animate-modal-pop w-full max-w-5xl max-h-[90vh] bg-[#0B1120]/95 backdrop-blur-2xl border border-white/[0.14] rounded-3xl shadow-[0_24px_80px_rgba(0,0,0,0.7)] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 border-b border-white/10 flex flex-wrap items-center justify-between gap-3 bg-white/[0.02]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-emerald-400 to-cyan-500 flex items-center justify-center text-slate-950 shadow-lg shadow-emerald-500/20">
              <FileSpreadsheet className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm md:text-base font-extrabold text-white tracking-tight">
                Báo Cáo Tổng Kết Ngày {summary.dateDisplay} — {summary.companyName}
              </h2>
              <p className="text-xs text-slate-400">
                Tổng hợp dữ liệu thời gian thực từ {kpis.activeStaffCount} nhân sự AI · Xuất chuẩn 4 Sheet Excel (.xlsx)
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleDownload}
              className="flex items-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-emerald-400 via-teal-400 to-cyan-400 hover:brightness-110 active:scale-[0.98] text-slate-950 text-xs sm:text-[13px] font-extrabold shadow-lg shadow-emerald-500/25 transition"
            >
              <Download className="w-4 h-4" />
              📊 Tải File Excel (.xlsx)
            </button>
            <button
              onClick={closeDailyReport}
              className="p-2 rounded-xl bg-white/[0.06] hover:bg-white/15 text-slate-300 hover:text-white transition"
              title="Đóng"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Download success confirmation strip */}
        {downloadedFile && (
          <div className="px-5 py-2 bg-emerald-500/15 border-b border-emerald-400/30 flex items-center justify-between text-xs text-emerald-200">
            <span className="flex items-center gap-1.5 font-semibold">
              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
              Đã xuất file <b className="font-mono text-white">{downloadedFile}</b> (4 Sheet: Tong_Quan_Ngay, Chi_Tiet_Cong_Viec, Ban_Hang_Tai_Chinh, Marketing_Ky_Thuat)
            </span>
            <button onClick={() => setDownloadedFile(null)} className="text-emerald-300 hover:text-white">
              Ẩn
            </button>
          </div>
        )}

        {/* 4 Quick KPI Cards */}
        <div className="px-5 pt-4 grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="p-3.5 rounded-2xl bg-white/[0.04] border border-white/[0.08] space-y-1">
            <div className="flex items-center justify-between text-[11px] text-slate-400 font-semibold">
              <span>Doanh Thu & Lợi Nhuận</span>
              <TrendingUp className="w-4 h-4 text-emerald-400" />
            </div>
            <div className="text-base font-black text-emerald-400 font-mono">{fmtVND(kpis.totalRevenue)}</div>
            <div className="text-[11px] text-slate-300">
              Lợi nhuận ròng: <b className="text-white">{fmtVND(kpis.netProfit)}</b>
            </div>
          </div>

          <div className="p-3.5 rounded-2xl bg-white/[0.04] border border-white/[0.08] space-y-1">
            <div className="flex items-center justify-between text-[11px] text-slate-400 font-semibold">
              <span>Đơn Hàng & Khách CRM</span>
              <ShoppingCart className="w-4 h-4 text-cyan-400" />
            </div>
            <div className="text-base font-black text-cyan-300 font-mono">
              {kpis.totalOrders} đơn · {kpis.newCustomers} khách
            </div>
            <div className="text-[11px] text-slate-300">
              Còn nợ: <b className="text-amber-300">{fmtVND(kpis.outstandingDebt)}</b>
            </div>
          </div>

          <div className="p-3.5 rounded-2xl bg-white/[0.04] border border-white/[0.08] space-y-1">
            <div className="flex items-center justify-between text-[11px] text-slate-400 font-semibold">
              <span>Công Việc 60 AI Agents</span>
              <Users className="w-4 h-4 text-amber-400" />
            </div>
            <div className="text-base font-black text-amber-300 font-mono">
              {kpis.tasksDone} / {kpis.tasksTotal} xong
            </div>
            <div className="text-[11px] text-slate-300">
              Tỷ lệ hoàn thành:{' '}
              <b className="text-white">
                {kpis.tasksTotal > 0 ? Math.round((kpis.tasksDone / kpis.tasksTotal) * 100) : 100}%
              </b>
            </div>
          </div>

          <div className="p-3.5 rounded-2xl bg-white/[0.04] border border-white/[0.08] space-y-1">
            <div className="flex items-center justify-between text-[11px] text-slate-400 font-semibold">
              <span>Video AI & Tech Ops</span>
              <Cpu className="w-4 h-4 text-pink-400" />
            </div>
            <div className="text-base font-black text-pink-300 font-mono">
              {kpis.videosProduced} video · {kpis.uptimePct}%
            </div>
            <div className="text-[11px] text-slate-300">
              Ticket đã fix: <b className="text-emerald-300">{kpis.techFixed}/{kpis.techTotal}</b>
            </div>
          </div>
        </div>

        {/* 4 Preview Tabs matching the 4 Excel Sheets */}
        <div className="px-5 pt-3 border-b border-white/10 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {(
            [
              ['OVERVIEW', 'Sheet 1: Tổng Quan & 15 Phòng Ban', Building2],
              ['WORK', `Sheet 2: Việc 60 Nhân Sự (${summary.workRows.length})`, Users],
              ['FINANCE', `Sheet 3: Bán Hàng & Sổ Quỹ (${summary.orderRows.length})`, ShoppingCart],
              ['MKT_TECH', `Sheet 4: Marketing & Kỹ Thuật`, Film],
            ] as const
          ).map(([key, label, Icon]) => {
            const active = tab === key;
            return (
              <button
                key={key}
                onClick={() => setTab(key)}
                className={`relative flex items-center gap-1.5 px-3 py-2 text-xs font-semibold whitespace-nowrap transition rounded-t-xl ${
                  active ? 'text-white bg-white/[0.06] font-bold' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Icon className={`w-3.5 h-3.5 ${active ? 'text-emerald-400' : 'opacity-75'}`} />
                {label}
                {active && (
                  <span
                    className="absolute bottom-0 left-2 right-2 h-[2.5px] rounded-full bg-emerald-400"
                    style={{ boxShadow: '0 0 10px rgba(52,211,153,0.75)' }}
                  />
                )}
              </button>
            );
          })}
        </div>

        {/* Tab Body */}
        <div className="flex-1 overflow-y-auto p-5">
          {tab === 'OVERVIEW' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {summary.departments.map((d) => (
                <div
                  key={d.department}
                  className="p-3.5 rounded-2xl bg-white/[0.04] border border-white/[0.08] hover:bg-white/[0.06] transition space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 font-bold text-xs text-white">
                      <span
                        className="w-2.5 h-2.5 rounded-full"
                        style={{ backgroundColor: d.color, boxShadow: `0 0 8px ${d.color}` }}
                      />
                      <span>{d.department}</span>
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-white/10 text-slate-300 font-mono">
                        {d.headcount} NV
                      </span>
                    </div>
                    <div className="text-[11px] font-mono text-emerald-300 font-bold">
                      {d.tasksDone}/{d.tasksTotal} việc · KPI {d.avgKpi}%
                    </div>
                  </div>
                  <p className="text-xs text-slate-300 leading-relaxed line-clamp-2">{d.highlight}</p>
                </div>
              ))}
            </div>
          )}

          {tab === 'WORK' && (
            <div className="overflow-x-auto rounded-2xl border border-white/10">
              <table className="w-full text-left text-xs">
                <thead className="bg-white/[0.05] text-slate-300 text-[11px]">
                  <tr>
                    <th className="py-2 px-3">STT</th>
                    <th className="py-2 px-3">Nhân sự</th>
                    <th className="py-2 px-3">Phòng ban</th>
                    <th className="py-2 px-3">Nội dung công việc</th>
                    <th className="py-2 px-3">Ưu tiên</th>
                    <th className="py-2 px-3">Trạng thái</th>
                    <th className="py-2 px-3">Giờ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06] text-slate-200">
                  {summary.workRows.map((r) => (
                    <tr key={`${r.code}-${r.stt}`} className="hover:bg-white/[0.04]">
                      <td className="py-2 px-3 font-mono text-slate-400">{r.stt}</td>
                      <td className="py-2 px-3 font-bold text-cyan-300 whitespace-nowrap">{r.role}</td>
                      <td className="py-2 px-3 text-slate-300 whitespace-nowrap">{r.department}</td>
                      <td className="py-2 px-3">{r.content}</td>
                      <td className="py-2 px-3 font-mono text-[11px]">{r.priority}</td>
                      <td className="py-2 px-3 whitespace-nowrap">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            r.isDone ? 'bg-emerald-500/20 text-emerald-300' : 'bg-amber-500/20 text-amber-300'
                          }`}
                        >
                          {r.status}
                        </span>
                      </td>
                      <td className="py-2 px-3 font-mono text-[11px] text-slate-400">{r.time}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {tab === 'FINANCE' && (
            <div className="space-y-4">
              <div className="space-y-2">
                <h4 className="text-xs font-extrabold text-emerald-300 uppercase tracking-wider">
                  Bảng A — Đơn Hàng Trong Ngày ({summary.orderRows.length})
                </h4>
                <div className="overflow-x-auto rounded-2xl border border-white/10">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-white/[0.05] text-slate-300 text-[11px]">
                      <tr>
                        <th className="py-2 px-3">Mã đơn</th>
                        <th className="py-2 px-3">Nguồn</th>
                        <th className="py-2 px-3">Khách hàng</th>
                        <th className="py-2 px-3">Sản phẩm</th>
                        <th className="py-2 px-3 text-right">Tổng tiền</th>
                        <th className="py-2 px-3 text-right">Còn nợ</th>
                        <th className="py-2 px-3">Giao vận</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/[0.06] text-slate-200">
                      {summary.orderRows.map((o) => (
                        <tr key={o.id} className="hover:bg-white/[0.04]">
                          <td className="py-2 px-3 font-mono text-cyan-300 font-bold">{o.id}</td>
                          <td className="py-2 px-3">{o.source}</td>
                          <td className="py-2 px-3 font-semibold">{o.customerName}</td>
                          <td className="py-2 px-3 text-slate-300">{o.itemsSummary}</td>
                          <td className="py-2 px-3 text-right font-mono text-emerald-300">{fmtVND(o.total)}</td>
                          <td className="py-2 px-3 text-right font-mono text-amber-300">{fmtVND(o.debt)}</td>
                          <td className="py-2 px-3">{o.shippingStatus}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="space-y-2">
                <h4 className="text-xs font-extrabold text-pink-300 uppercase tracking-wider">
                  Bảng B — Sổ Quỹ Thu / Chi & Thu Nợ ({summary.cashRows.length})
                </h4>
                <div className="overflow-x-auto rounded-2xl border border-white/10">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-white/[0.05] text-slate-300 text-[11px]">
                      <tr>
                        <th className="py-2 px-3">Thời gian</th>
                        <th className="py-2 px-3">Loại</th>
                        <th className="py-2 px-3">Phụ trách</th>
                        <th className="py-2 px-3">Nội dung</th>
                        <th className="py-2 px-3 text-right">Số tiền</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/[0.06] text-slate-200">
                      {summary.cashRows.map((c) => (
                        <tr key={c.id} className="hover:bg-white/[0.04]">
                          <td className="py-2 px-3 font-mono text-slate-400">{c.date}</td>
                          <td className="py-2 px-3">
                            <span
                              className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                                c.type === 'Thu' ? 'bg-emerald-500/20 text-emerald-300' : 'bg-rose-500/20 text-rose-300'
                              }`}
                            >
                              {c.type}
                            </span>
                          </td>
                          <td className="py-2 px-3 font-bold text-violet-300">{c.owner}</td>
                          <td className="py-2 px-3">{c.note}</td>
                          <td className="py-2 px-3 text-right font-mono font-bold">{fmtVND(c.amount)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {tab === 'MKT_TECH' && (
            <div className="space-y-4">
              <div className="space-y-2">
                <h4 className="text-xs font-extrabold text-pink-300 uppercase tracking-wider">
                  Bảng A — Video Marketing AI ({summary.videoRows.length})
                </h4>
                {summary.videoRows.length === 0 ? (
                  <div className="p-4 rounded-2xl bg-white/[0.03] border border-white/10 text-xs text-slate-400">
                    Chưa có video mới trong phiên này — vào Tab 3 (Marketing & AI) để @CMO / @VideoEditor quay video!
                  </div>
                ) : (
                  <div className="overflow-x-auto rounded-2xl border border-white/10">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-white/[0.05] text-slate-300 text-[11px]">
                        <tr>
                          <th className="py-2 px-3">Mã Video</th>
                          <th className="py-2 px-3">Sản phẩm</th>
                          <th className="py-2 px-3">Thời lượng</th>
                          <th className="py-2 px-3">TikTok @nocvuong06</th>
                          <th className="py-2 px-3 text-right">Views</th>
                          <th className="py-2 px-3 text-right">Leads CRM</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/[0.06] text-slate-200">
                        {summary.videoRows.map((v) => (
                          <tr key={v.id} className="hover:bg-white/[0.04]">
                            <td className="py-2 px-3 font-mono text-pink-300">{v.id}</td>
                            <td className="py-2 px-3">{v.productName}</td>
                            <td className="py-2 px-3 font-mono">{v.durationLabel} ({v.aspect})</td>
                            <td className="py-2 px-3 text-emerald-300">{v.tiktokStatus}</td>
                            <td className="py-2 px-3 text-right font-mono">{v.views.toLocaleString('vi-VN')}</td>
                            <td className="py-2 px-3 text-right font-mono text-cyan-300">{v.leads}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              <div className="space-y-2">
                <h4 className="text-xs font-extrabold text-cyan-300 uppercase tracking-wider">
                  Bảng B — Ticket Kỹ Thuật & Sự Cố Server ({summary.techRows.length})
                </h4>
                <div className="overflow-x-auto rounded-2xl border border-white/10">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-white/[0.05] text-slate-300 text-[11px]">
                      <tr>
                        <th className="py-2 px-3">Mã Ticket</th>
                        <th className="py-2 px-3">Người xử lý</th>
                        <th className="py-2 px-3">Nội dung</th>
                        <th className="py-2 px-3">Mức độ</th>
                        <th className="py-2 px-3">Trạng thái</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/[0.06] text-slate-200">
                      {summary.techRows.map((t) => (
                        <tr key={t.id} className="hover:bg-white/[0.04]">
                          <td className="py-2 px-3 font-mono text-cyan-300">{t.id}</td>
                          <td className="py-2 px-3 font-bold">{t.assignee}</td>
                          <td className="py-2 px-3">{t.title}</td>
                          <td className="py-2 px-3 font-mono">{t.severity}</td>
                          <td className="py-2 px-3">{t.status}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
