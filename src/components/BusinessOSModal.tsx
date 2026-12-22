import React, { useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import {
  AlertTriangle,
  Award,
  BatteryCharging,
  BookOpen,
  Building2,
  Cpu,
  Download,
  Film,
  MapPin,
  Megaphone,
  Minus,
  PackageCheck,
  Pencil,
  Plus,
  Printer,
  Search,
  Send,
  Settings,
  ShoppingCart,
  Sparkles,
  Trash2,
  Users,
  Wallet,
  X,
  Zap,
} from 'lucide-react';
import { BusinessModuleKey, useOfficeStore } from '../store/officeStore';
import {
  calcStaffNetSalary,
  CustomerItem,
  MarketingCampaign,
  OrderShippingStatus,
  ProductItem,
  SalesOrder,
  useBusinessStore,
} from '../store/businessStore';
import { AGENTS, AgentRole, ZoneId } from '../shared/officeData';
import { autonomousEngine } from '../engine/AutonomousEngine';
import { ProVideoStudio } from './ProVideoStudio';
import { AIVideoStudio } from './AIVideoStudio';
import { RealConnectionsPanel } from './RealConnectionsPanel';
import { HRCommandTab } from './HRCommandTab';
import { QuickTaskAssigner } from './QuickTaskAssigner';
import { LowStockQuickBar } from './LowStockQuickBar';
import { OmnichannelInboxCard } from './OmnichannelInboxCard';
import { AIBrainConfigPanel } from './AIBrainConfigPanel';
import { TechCommandCenter } from './TechCommandCenter';
import { KnowledgeWorkflowTab } from './KnowledgeWorkflowTab';
import { audioManager } from '../engine/AudioManager';
import { generateVietQrSvgUrl } from '../utils/productArtwork';
import {
  exportCashbookCSV,
  exportPayrollCSV,
  printFinancialReportPDF,
  printInvoicePDF,
} from '../utils/exportReports';

const MODULE_OWNERS: Record<BusinessModuleKey, string> = {
  SALES: 'T1 (@Sales, @Warehouse) + T4 Sky VIP (@GlobalBiz, @VIP_Concierge)',
  CRM: 'T1 (@CS, @Telesale) + T2 Đối tác (@Partner_Mgr)',
  MARKETING: 'T1 (@CMO, @Designer) + T3 Media Hub (@Livestreamer, @PodcastHost)',
  FINANCE: 'T1 (@CFO, @Accountant) + T4 HĐQT (@InvestorRel, @StrategyDir)',
  HR: 'T1 (@HR, @COO) + T2 Học viện (@Trainer, @Mentor_AI)',
  TECH: 'T1 (@CTO, @Dev) + T2 AI Lab (@AI_Lead) + T3 NOC (@CloudArch, @NetSec)',
  KNOWLEDGE: 'T2 AI Lab (@AI_Lead, @Researcher) + 60 AI Agents RAG & Workflow Engine',
};

const MODULE_UPPER_SYNC: Record<
  BusinessModuleKey,
  { floor: 2 | 3 | 4; zoneId: ZoneId; label: string; colorClass: string }
> = {
  SALES: {
    floor: 4,
    zoneId: 'ZONE_SKY_VIP',
    label: 'Bay tới T4 · Sky VIP',
    colorClass: 'bg-teal-500/20 text-teal-200 border-teal-400/40 hover:bg-teal-500/30',
  },
  CRM: {
    floor: 2,
    zoneId: 'ZONE_ACADEMY',
    label: 'Bay tới T2 · Đối Tác',
    colorClass: 'bg-cyan-500/20 text-cyan-200 border-cyan-400/40 hover:bg-cyan-500/30',
  },
  MARKETING: {
    floor: 3,
    zoneId: 'ZONE_MEDIA_HUB',
    label: 'Bay tới T3 · Media Hub',
    colorClass: 'bg-pink-500/20 text-pink-200 border-pink-400/40 hover:bg-pink-500/30',
  },
  FINANCE: {
    floor: 4,
    zoneId: 'ZONE_BOARDROOM',
    label: 'Bay tới T4 · HĐQT',
    colorClass: 'bg-amber-500/20 text-amber-200 border-amber-400/40 hover:bg-amber-500/30',
  },
  HR: {
    floor: 2,
    zoneId: 'ZONE_ACADEMY',
    label: 'Bay tới T2 · Học Viện',
    colorClass: 'bg-violet-500/20 text-violet-200 border-violet-400/40 hover:bg-violet-500/30',
  },
  TECH: {
    floor: 3,
    zoneId: 'ZONE_CLOUD_NOC',
    label: 'Bay tới T3 · Cloud NOC',
    colorClass: 'bg-indigo-500/20 text-indigo-200 border-indigo-400/40 hover:bg-indigo-500/30',
  },
  KNOWLEDGE: {
    floor: 2,
    zoneId: 'ZONE_AI_LAB',
    label: 'Bay tới T2 · AI Lab RAG',
    colorClass: 'bg-cyan-500/20 text-cyan-200 border-cyan-400/40 hover:bg-cyan-500/30',
  },
};

const RECRUIT_PRESETS = [
  { label: 'Kế toán công nợ', room: 'Phòng Kế Toán Công Nợ', agent: '@Accountant', color: '#ec4899' },
  { label: 'Editor Video AI', room: 'Studio Dựng Phim AI', agent: '@VideoEditor', color: '#f43f5e' },
  { label: 'Chuyên viên Ads', room: 'Phòng Performance Ads', agent: '@AdsSpecialist', color: '#f59e0b' },
  { label: 'AI Researcher', room: 'Phòng R&D AI Lab', agent: '@Researcher', color: '#06b6d4' },
  { label: 'Quản lý Kho vận', room: 'Trung tâm Logistics', agent: '@LogisticsLead', color: '#10b981' },
];

const MODULES: {
  key: BusinessModuleKey;
  label: string;
  bg: string;
  icon: React.FC<{ className?: string }>;
}[] = [
  { key: 'SALES', label: '1. Bán Hàng & Kho', bg: 'bg-emerald-500', icon: ShoppingCart },
  { key: 'CRM', label: '2. Khách Hàng CRM', bg: 'bg-blue-500', icon: Users },
  { key: 'MARKETING', label: '3. Marketing & AI', bg: 'bg-rose-500', icon: Megaphone },
  { key: 'FINANCE', label: '4. Tiền & Báo Cáo', bg: 'bg-pink-500', icon: Wallet },
  { key: 'HR', label: '5. Nhân Sự & Việc', bg: 'bg-violet-500', icon: Building2 },
  { key: 'TECH', label: '6. Kĩ Thuật (Tech)', bg: 'bg-slate-600', icon: Cpu },
  { key: 'KNOWLEDGE', label: '7. Tri Thức & Tự Động', bg: 'bg-cyan-500', icon: BookOpen },
];

const fmtVND = (n: number) => `${Math.round(n).toLocaleString('vi-VN')} đ`;

export const BusinessOSModal: React.FC = () => {
  const showBusinessOS = useOfficeStore((s) => s.showBusinessOS);
  const activeModule = useOfficeStore((s) => s.activeBusinessModule) ?? 'SALES';
  const openBusinessOS = useOfficeStore((s) => s.openBusinessOS);
  const closeBusinessOS = useOfficeStore((s) => s.closeBusinessOS);
  const setActiveFloor = useOfficeStore((s) => s.setActiveFloor);
  const setFocusZone = useOfficeStore((s) => s.setFocusZone);
  const openDailyReport = useOfficeStore((s) => s.openDailyReport);
  const triggerBusinessEvent = useOfficeStore((s) => s.triggerBusinessEvent);
  const sendCommand = useOfficeStore((s) => s.sendCommand);
  const agentsMap = useOfficeStore((s) => s.agents);
  const agentVitals = useOfficeStore((s) => s.agentVitals);
  const setAgentMood = useOfficeStore((s) => s.setAgentMood);
  const dispatchAutonomousAction = useOfficeStore((s) => s.dispatchAutonomousAction);
  const addNotification = useOfficeStore((s) => s.addNotification);
  const setFocusPoint = useOfficeStore((s) => s.setFocusPoint);
  const spawnVisitor = useOfficeStore((s) => s.spawnVisitor);

  const {
    companyProfile,
    products,
    inventoryLogs,
    customers,
    orders,
    chats,
    campaigns,
    marketingVideos,
    cashbook,
    staff,
    customZones,
    moduleAutoWork,
    moduleLastAction,
    salesBoostMode,
    updateCompanyProfile,
    toggleModuleAutoWork,
    setSalesBoostMode,
    createOrder,
    updateOrderShippingStatus,
    cancelOrder,
    restockProduct,
    bulkRestockLowStock,
    addProduct,
    updateProduct,
    deleteProduct,
    logStockAudit,
    moveCustomerStage,
    addCustomer,
    deleteCustomer,
    collectCustomerDebt,
    replyChat,
    assignChatAgent,
    addCampaign,
    cycleCampaignStatus,
    addCashEntry,
    adjustStaffWorkDays,
    adjustStaffOtDays,
    rewardStaffHot,
    removeStaff,
    payMonthlyPayroll,
    addCustomZone,
    removeCustomZone,
  } = useBusinessStore(
    useShallow((s) => ({
      companyProfile: s.companyProfile,
      products: s.products,
      inventoryLogs: s.inventoryLogs,
      customers: s.customers,
      orders: s.orders,
      chats: s.chats,
      campaigns: s.campaigns,
      marketingVideos: s.marketingVideos,
      cashbook: s.cashbook,
      staff: s.staff,
      customZones: s.customZones,
      moduleAutoWork: s.moduleAutoWork,
      moduleLastAction: s.moduleLastAction,
      salesBoostMode: s.salesBoostMode,
      updateCompanyProfile: s.updateCompanyProfile,
      toggleModuleAutoWork: s.toggleModuleAutoWork,
      setSalesBoostMode: s.setSalesBoostMode,
      createOrder: s.createOrder,
      updateOrderShippingStatus: s.updateOrderShippingStatus,
      cancelOrder: s.cancelOrder,
      restockProduct: s.restockProduct,
      bulkRestockLowStock: s.bulkRestockLowStock,
      addProduct: s.addProduct,
      updateProduct: s.updateProduct,
      deleteProduct: s.deleteProduct,
      logStockAudit: s.logStockAudit,
      moveCustomerStage: s.moveCustomerStage,
      addCustomer: s.addCustomer,
      deleteCustomer: s.deleteCustomer,
      collectCustomerDebt: s.collectCustomerDebt,
      replyChat: s.replyChat,
      assignChatAgent: s.assignChatAgent,
      addCampaign: s.addCampaign,
      cycleCampaignStatus: s.cycleCampaignStatus,
      addCashEntry: s.addCashEntry,
      adjustStaffWorkDays: s.adjustStaffWorkDays,
      adjustStaffOtDays: s.adjustStaffOtDays,
      rewardStaffHot: s.rewardStaffHot,
      removeStaff: s.removeStaff,
      payMonthlyPayroll: s.payMonthlyPayroll,
      addCustomZone: s.addCustomZone,
      removeCustomZone: s.removeCustomZone,
    }))
  );

  const [showSettings, setShowSettings] = useState(false);
  const [editingCompanyName, setEditingCompanyName] = useState(false);
  const [companyNameDraft, setCompanyNameDraft] = useState('');

  // POS State
  const [salesSubTab, setSalesSubTab] = useState<'POS_WH' | 'ORDERS'>('POS_WH');
  const [selectedCustId, setSelectedCustId] = useState(customers[0]?.id ?? 'C1');
  const [cart, setCart] = useState<{ productId: string; qty: number }[]>([{ productId: 'P1', qty: 1 }]);
  const [discountPct, setDiscountPct] = useState<number>(0);
  const [voucherInput, setVoucherInput] = useState('');
  const [appliedVoucher, setAppliedVoucher] = useState<{ code: string; label: string; pct?: number; flat?: number } | null>(null);
  const [barcodeInput, setBarcodeInput] = useState('');
  const [payMethod, setPayMethod] = useState<SalesOrder['paymentMethod']>('Chuyển khoản');
  const [paidInput, setPaidInput] = useState<string>('15000000');
  const [orderType, setOrderType] = useState<SalesOrder['type']>('POS');
  const [previewOrderId, setPreviewOrderId] = useState<string | null>(null);
  const [qrMemoCode] = useState(() => `ORD-${Math.floor(2000 + Math.random() * 7900)}`);
  const [showNewProd, setShowNewProd] = useState(false);
  const [newSku, setNewSku] = useState('');
  const [newProdName, setNewProdName] = useState('');
  const [newProdPrice, setNewProdPrice] = useState('5000000');
  const [newProdCategory, setNewProdCategory] = useState<ProductItem['category']>('Phần mềm & AI');
  const [newProdImg, setNewProdImg] = useState<string>('');
  const [whSearch, setWhSearch] = useState('');
  const [whCatFilter, setWhCatFilter] = useState<'ALL' | ProductItem['category']>('ALL');
  const [whStatusFilter, setWhStatusFilter] = useState<'ALL' | 'LOW' | 'HIGH'>('ALL');
  const [editingProdId, setEditingProdId] = useState<string | null>(null);
  const [editPrice, setEditPrice] = useState('');
  const [editStock, setEditStock] = useState('');
  const [editImg, setEditImg] = useState('');

  // CRM State
  const [selectedChatId, setSelectedChatId] = useState(chats[0]?.id ?? 'CH-1');
  const [chatReply, setChatReply] = useState('');
  const [newCustName, setNewCustName] = useState('');
  const [newCustPhone, setNewCustPhone] = useState('');
  const [newCustComp, setNewCustComp] = useState('');

  // Marketing & Studio Video State
  const [mktSubTab, setMktSubTab] = useState<'AI_STUDIO' | 'VIDEO_STUDIO' | 'CAMPAIGNS'>('AI_STUDIO');
  const [mktTitle, setMktTitle] = useState('');
  const [mktFormat, setMktFormat] = useState<MarketingCampaign['format']>('Video ngắn');
  const [mktChannel, setMktChannel] = useState<MarketingCampaign['channel']>('TikTok');
  const [mktContent, setMktContent] = useState('');
  const [mktPrompt, setMktPrompt] = useState('3D glass corporate HQ isometric banner, vibrant emerald & cyan, 8k');
  const [generatedBanner, setGeneratedBanner] = useState(false);

  // Finance State
  const [cashAmt, setCashAmt] = useState('');
  const [cashNote, setCashNote] = useState('');
  const [cashType, setCashType] = useState<'THU' | 'CHI'>('THU');
  const [cashFilter, setCashFilter] = useState<'ALL' | 'THU' | 'CHI'>('ALL');

  // HR & Custom Zone State
  const [botReport, setBotReport] = useState<string | null>(null);
  const [newZoneName, setNewZoneName] = useState('');
  const [newZoneAgent, setNewZoneAgent] = useState('');
  const [newZonePlacement, setNewZonePlacement] = useState<'FLOOR_2' | 'WING_EAST' | 'WING_WEST'>('FLOOR_2');

  if (!showBusinessOS) return null;

  const cartSubtotal = cart.reduce((sum, item) => {
    const p = products.find((x) => x.id === item.productId);
    return sum + (p ? p.price * item.qty : 0);
  }, 0);
  const afterPctTotal = Math.round(cartSubtotal * (1 - discountPct / 100));
  const voucherDiscountAmount = appliedVoucher
    ? appliedVoucher.pct
      ? Math.round(afterPctTotal * (appliedVoucher.pct / 100))
      : appliedVoucher.flat ?? 0
    : 0;
  const cartTotal = Math.max(0, afterPctTotal - voucherDiscountAmount);

  const totalThu = cashbook.filter((c) => c.type === 'THU').reduce((s, c) => s + c.amount, 0);
  const totalChi = cashbook.filter((c) => c.type === 'CHI').reduce((s, c) => s + c.amount, 0);
  const closingCash = companyProfile.openingCash + totalThu - totalChi;
  const totalDebt = customers.reduce((s, c) => s + c.debt, 0);
  const totalStockValue = products.reduce((s, p) => s + p.cost * p.stock, 0);
  const revenuePct = Math.min(100, Math.round((totalThu / Math.max(1, companyProfile.revenueTarget)) * 100));

  const applyVoucherCode = (rawCode: string) => {
    const code = rawCode.trim().toUpperCase();
    if (!code) {
      setAppliedVoucher(null);
      return;
    }
    const VOUCHERS: Record<string, { code: string; label: string; pct?: number; flat?: number }> = {
      CLAW10: { code: 'CLAW10', label: 'Giảm 10% toàn đơn', pct: 10 },
      VIP500K: { code: 'VIP500K', label: 'Giảm trực tiếp 500.000đ', flat: 500000 },
      SALE20: { code: 'SALE20', label: 'Giảm 20% Flash Sale', pct: 20 },
    };
    const found = VOUCHERS[code];
    if (found) {
      setAppliedVoucher(found);
      setVoucherInput(code);
      audioManager.playNotification();
      addNotification('success', `🎟️ Đã áp dụng Voucher ${found.code}: ${found.label}!`);
    } else {
      addNotification('crisis', `Mã giảm giá "${code}" không hợp lệ (Thử: CLAW10, VIP500K, SALE20).`);
    }
  };

  const handleBarcodeQuickAdd = (raw: string) => {
    const q = raw.trim().toLowerCase();
    if (!q) return;
    const match = products.find(
      (p) => p.sku.toLowerCase() === q || p.sku.toLowerCase().includes(q) || p.name.toLowerCase().includes(q)
    );
    if (!match) {
      addNotification('info', `Không tìm thấy mã SKU "${raw}".`);
      return;
    }
    setCart((prev) => {
      const found = prev.find((x) => x.productId === match.id);
      if (found) return prev.map((x) => (x.productId === match.id ? { ...x, qty: x.qty + 1 } : x));
      return [...prev, { productId: match.id, qty: 1 }];
    });
    setBarcodeInput('');
    audioManager.playNotification();
    addNotification('success', `📷 Quét mã ${match.sku} → Đã thêm "${match.name}" vào giỏ hàng!`);
  };

  const handleCheckout = (overridePaid?: number) => {
    if (cart.length === 0) return;
    const paid = overridePaid !== undefined ? overridePaid : payMethod === 'Công nợ' ? 0 : Number(paidInput) || 0;
    const ord = createOrder(
      selectedCustId,
      cart,
      paid,
      orderType,
      discountPct,
      payMethod,
      appliedVoucher?.code,
      voucherDiscountAmount
    );
    if (ord) {
      triggerBusinessEvent('ORDER_CREATED', {
        orderId: ord.id,
        customerName: ord.customerName,
        total: ord.total,
        debt: ord.debt,
      });
      // Spawn 3D VIP Customer walking into ZONE_SALES to sign contract!
      spawnVisitor('CUSTOMER', `Khách: ${ord.customerName}`, ord.id);
      setPreviewOrderId(ord.id);
    }
  };

  const handleStockCheck = () => {
    logStockAudit();
    triggerBusinessEvent('STOCK_CHECK');
  };

  const handleCollectDebt = (cust: CustomerItem) => {
    collectCustomerDebt(cust.id, cust.debt);
    sendCommand(`@CFO đã thu đủ công nợ ${fmtVND(cust.debt)} từ ${cust.name} (${cust.company}), cập nhật sổ quỹ!`);
  };

  const handleBotSummary = () => {
    const lowSkus = products.filter((p) => p.stock <= 5).map((p) => p.sku);
    const summary = `📊 BOT TRƯỞNG (@COO): Quỹ hiện tại ${fmtVND(closingCash)} | Doanh thu thu ${fmtVND(totalThu)} (${revenuePct}% mục tiêu) | Công nợ ${fmtVND(totalDebt)} | Kho sắp hết: ${lowSkus.join(', ') || 'Ổn định'}. Đã tự động nhắc @Sales kiểm kho & @CFO đốc công nợ!`;
    setBotReport(summary);
    sendCommand(`@COO bảo @Sales kiểm tra ngay các mã sắp hết (${lowSkus.join(', ') || 'toàn bộ kho'})`);
  };

  const previewOrder = orders.find((o) => o.id === previewOrderId);
  const activeChat = chats.find((c) => c.id === selectedChatId);

  return (
    <div className="pointer-events-auto fixed inset-0 bg-slate-950/70 backdrop-blur-md z-[60] flex items-center justify-center p-2.5 md:p-5">
      <div className="animate-modal-pop w-full max-w-6xl h-[90vh] bg-[#0B1120]/94 backdrop-blur-2xl border border-white/[0.12] rounded-3xl shadow-[0_24px_80px_rgba(0,0,0,0.65)] flex flex-col overflow-hidden">
        {/* Top Header */}
        <div className="px-5 py-3.5 border-b border-slate-800 flex items-center justify-between gap-3 bg-slate-950/70">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-cyan-400 to-emerald-500 flex items-center justify-center text-slate-950 font-black text-sm shrink-0">
              OS
            </div>
            <div>
              {editingCompanyName ? (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (companyNameDraft.trim()) {
                      updateCompanyProfile({ name: companyNameDraft.trim() });
                      addNotification('success', `🏢 Đã đổi tên công ty thành "${companyNameDraft.trim()}"!`);
                    }
                    setEditingCompanyName(false);
                  }}
                  className="flex items-center gap-1.5"
                >
                  <input
                    autoFocus
                    value={companyNameDraft}
                    onChange={(e) => setCompanyNameDraft(e.target.value)}
                    className="px-2.5 py-0.5 rounded-lg bg-slate-900 border border-cyan-400 text-sm font-extrabold text-white focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="px-2 py-0.5 rounded-lg bg-cyan-400 text-slate-950 text-xs font-black"
                  >
                    Lưu
                  </button>
                </form>
              ) : (
                <div className="flex items-center gap-1.5">
                  <h2 className="text-sm md:text-base font-extrabold text-white tracking-wide">
                    {companyProfile.name} — BUSINESS OS
                  </h2>
                  <button
                    type="button"
                    onClick={() => {
                      setCompanyNameDraft(companyProfile.name);
                      setEditingCompanyName(true);
                    }}
                    className="p-1 rounded-lg text-slate-400 hover:text-cyan-300 hover:bg-white/10 transition"
                    title="Đổi tên công ty nhanh (đồng bộ biển nóc 3D, /shop & Bot Zalo)"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
              <p className="text-[11px] text-slate-400 truncate max-w-xl">
                {companyProfile.industry} · Mục tiêu: {companyProfile.sprintGoal}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.dispatchEvent(new Event('claw3d-open-palette'))}
              className="hidden sm:flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-white/[0.06] hover:bg-white/12 border border-white/10 text-slate-200 text-xs font-bold transition"
              title="Mở bảng điều hướng nhanh (Ctrl+K)"
            >
              <Search className="w-3.5 h-3.5 text-cyan-400" />
              <span>Tìm nhanh</span>
              <kbd className="px-1.5 py-0.5 rounded bg-slate-900 text-[10px] font-mono text-slate-400 border border-white/10">
                Ctrl+K
              </kbd>
            </button>
            <button
              onClick={() => setShowSettings((v) => !v)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition ${
                showSettings ? 'bg-amber-400 text-slate-950' : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
              }`}
            >
              <Settings className="w-3.5 h-3.5" />
              Hồ sơ Công ty
            </button>
            <button
              onClick={closeBusinessOS}
              className="p-2 rounded-xl bg-slate-800 text-slate-300 hover:text-white hover:bg-slate-700 transition"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Collapsible Company Profile Settings + LLM Brain Config */}
        {showSettings && (
          <div className="px-5 py-3.5 bg-slate-950/92 border-b border-amber-500/40 space-y-3 text-xs">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
              <div>
                <label className="text-[10px] text-amber-300 block mb-1">Tên Công Ty (hiện trên biển 3D)</label>
                <input
                  value={companyProfile.name}
                  onChange={(e) => updateCompanyProfile({ name: e.target.value })}
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-white"
                />
              </div>
              <div>
                <label className="text-[10px] text-amber-300 block mb-1">Lĩnh Vực Kinh Doanh</label>
                <input
                  value={companyProfile.industry}
                  onChange={(e) => updateCompanyProfile({ industry: e.target.value })}
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-white"
                />
              </div>
              <div>
                <label className="text-[10px] text-amber-300 block mb-1">Mục Tiêu Sprint Hiện Tại</label>
                <input
                  value={companyProfile.sprintGoal}
                  onChange={(e) => updateCompanyProfile({ sprintGoal: e.target.value })}
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-white"
                />
              </div>
              <div>
                <label className="text-[10px] text-amber-300 block mb-1">Chỉ Tiêu Doanh Thu (VNĐ)</label>
                <input
                  type="number"
                  value={companyProfile.revenueTarget}
                  onChange={(e) => updateCompanyProfile({ revenueTarget: Number(e.target.value) || 0 })}
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-white"
                />
              </div>
            </div>

            {/* Upgraded Auto-Connect AI Brain Config (Synced 1:1 with Main Screen AI Brain HUD) */}
            <AIBrainConfigPanel />

            {/* Real 24/7 Connections (VietQR/SePay, Supabase DB, Google Calendar ICS, AI Video) */}
            <RealConnectionsPanel />
          </div>
        )}

        {/* 6 Module Spatial OS Tabs with Glowing Underline Indicator */}
        <div className="shrink-0 px-4 pt-1 border-b border-white/[0.10] flex items-center gap-1.5 overflow-x-auto no-scrollbar bg-[#0B1120]/85">
          {MODULES.map((m) => {
            const Icon = m.icon;
            const isActive = activeModule === m.key;
            return (
              <button
                key={m.key}
                onClick={() => openBusinessOS(m.key)}
                className={`relative flex items-center gap-2 px-3.5 py-2.5 rounded-t-xl text-xs sm:text-[13px] font-semibold whitespace-nowrap transition ${
                  isActive
                    ? 'text-white bg-white/[0.06] font-bold'
                    : 'text-slate-400 hover:text-slate-100 hover:bg-white/[0.04]'
                }`}
              >
                <Icon className={`w-4 h-4 ${isActive ? 'text-cyan-400' : 'opacity-75'}`} />
                {m.label}
                {isActive && (
                  <span
                    className={`absolute bottom-0 left-2 right-2 h-[2.5px] rounded-full ${m.bg}`}
                    style={{ boxShadow: '0 0 12px rgba(56, 189, 248, 0.75)' }}
                  />
                )}
              </button>
            );
          })}
        </div>

        {/* Live Sync Bar (Agent-Owned Module Status + Upper Floor Camera Jump + Auto-Work Toggle) */}
        {(() => {
          const syncModuleKey = activeModule === 'KNOWLEDGE' ? 'TECH' : activeModule;
          const isAutoOn = moduleAutoWork[syncModuleKey];
          const lastAct = moduleLastAction[syncModuleKey];
          const upperLink = MODULE_UPPER_SYNC[activeModule];
          return (
            <div className="shrink-0 px-5 py-1.5 border-b border-slate-800/80 bg-slate-950/75 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 min-w-0 flex-1">
                <span
                  className={`w-2 h-2 rounded-full shrink-0 ${
                    isAutoOn ? 'bg-emerald-400 animate-pulse' : 'bg-slate-500'
                  }`}
                />
                <span className="font-bold text-emerald-300 shrink-0">
                  {isAutoOn ? 'Đồng bộ 4 tầng:' : 'Tạm dừng:'}{' '}
                  <span className="text-white">{MODULE_OWNERS[activeModule]}</span>
                </span>
                <span className="text-slate-600 hidden sm:inline">—</span>
                <span className="text-slate-300 truncate">
                  Gần nhất: <b className="text-cyan-300">{lastAct?.text}</b>{' '}
                  <span className="font-mono text-[10px] text-slate-400">({lastAct?.time})</span>
                </span>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  onClick={() => {
                    closeBusinessOS();
                    setActiveFloor(upperLink.floor);
                    setFocusZone(upperLink.zoneId);
                  }}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition flex items-center gap-1 ${upperLink.colorClass}`}
                  title={`Đóng bảng và bay thẳng Camera 3D tới ${upperLink.label}`}
                >
                  <MapPin className="w-3 h-3" />
                  {upperLink.label}
                </button>
                <button
                  onClick={() => toggleModuleAutoWork(syncModuleKey)}
                  className={`px-3 py-1 rounded-lg text-[11px] font-extrabold transition shrink-0 ${
                    isAutoOn
                      ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/50 hover:bg-emerald-500/30'
                      : 'bg-slate-800 text-slate-400 border border-slate-700 hover:text-white'
                  }`}
                >
                  Auto-Work: {isAutoOn ? 'BẬT' : 'TẮT'}
                </button>
              </div>
            </div>
          );
        })()}

        {/* Body Content */}
        <div className="flex-1 min-h-0 overflow-y-auto p-3.5 md:p-5">
          {/* 1. BÁN HÀNG & KHO PRO (POS + VietQR + Voucher + Barcode + Lịch Sử Đơn Hàng) */}
          {activeModule === 'SALES' && (
            <div className="space-y-4">
              {/* Sales Boost Mode + 5-VIP Blitz + Live Milestone Bar */}
              <div className="p-3.5 rounded-2xl bg-gradient-to-r from-emerald-950/80 via-slate-950/90 to-amber-950/60 border border-emerald-500/40 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-xs font-extrabold text-emerald-300 mr-1">
                      📈 Tốc độ Tự Động Bán Hàng:
                    </span>
                    {(
                      [
                        ['NORMAL', '🐢 Bình thường', '1 đơn / 25–40s'],
                        ['PEAK', '🔥 Cao điểm / Flash Sale', '1 đơn / 8–12s'],
                        ['TURBO', '🚀 Bùng nổ KPI (Auto-Turbo)', '1 đơn / 4–6s'],
                      ] as const
                    ).map(([mKey, label, hint]) => (
                      <button
                        key={mKey}
                        onClick={() => {
                          setSalesBoostMode(mKey);
                          autonomousEngine.restartSalesBoostLoop();
                          addNotification('success', `📈 Đã chuyển tốc độ bán hàng: ${label} (${hint})`);
                        }}
                        title={hint}
                        className={`px-3 py-1.5 rounded-xl text-xs font-extrabold transition border ${
                          salesBoostMode === mKey
                            ? mKey === 'TURBO'
                              ? 'bg-gradient-to-r from-amber-400 to-rose-500 text-slate-950 border-amber-300 shadow-lg shadow-amber-500/25'
                              : mKey === 'PEAK'
                              ? 'bg-orange-500 text-slate-950 border-orange-300 shadow-lg'
                              : 'bg-emerald-400 text-slate-950 border-emerald-300'
                            : 'bg-white/[0.06] text-slate-300 border-white/10 hover:bg-white/15 hover:text-white'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>

                  <button
                    onClick={() => autonomousEngine.triggerSalesBlitz5Vip()}
                    className="px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-amber-400 via-yellow-400 to-emerald-400 hover:brightness-110 active:scale-[0.98] text-slate-950 text-xs font-black shadow-lg shadow-amber-500/25 transition shrink-0"
                  >
                    ⚡ Chạy Chiến Dịch Đẩy Số Ngay (+5 Đơn VIP)
                  </button>
                </div>

                {/* Live Revenue Milestone Bar + @Warehouse Auto-Restock Indicator */}
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                  <div className="flex items-center gap-2 text-slate-200">
                    <span className="font-bold text-emerald-300">
                      Doanh thu thực thu: {fmtVND(totalThu)}
                    </span>
                    <span className="text-slate-500">/</span>
                    <span className="font-bold text-amber-300">
                      Mốc mục tiêu: {fmtVND(companyProfile.revenueTarget)} ({revenuePct}%)
                    </span>
                  </div>
                  <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-400/35 text-emerald-300 text-[10px] font-bold">
                    📦 @Warehouse Auto-Restock: BẬT (+20 SP khi tồn &lt; 5)
                  </span>
                </div>
                <div className="h-2 w-full rounded-full bg-slate-900 border border-white/10 overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-emerald-400 via-cyan-400 to-amber-400 transition-all duration-500"
                    style={{ width: `${Math.min(100, revenuePct)}%` }}
                  />
                </div>
              </div>

              {/* Sub-tab Switcher */}
              <LowStockQuickBar />

              <div className="flex items-center gap-2">
                <button
                  onClick={() => setSalesSubTab('POS_WH')}
                  className={`px-3.5 py-2 rounded-xl text-xs font-extrabold transition ${
                    salesSubTab === 'POS_WH'
                      ? 'bg-emerald-500 text-slate-950 shadow-lg'
                      : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                  }`}
                >
                  🛒 Quầy POS & Kho ({products.length} SKU)
                </button>
                <button
                  onClick={() => setSalesSubTab('ORDERS')}
                  className={`px-3.5 py-2 rounded-xl text-xs font-extrabold transition ${
                    salesSubTab === 'ORDERS'
                      ? 'bg-emerald-500 text-slate-950 shadow-lg'
                      : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                  }`}
                >
                  🧾 Lịch Sử Đơn Hàng ({orders.length})
                </button>
              </div>

              {salesSubTab === 'ORDERS' ? (
                <div className="bg-slate-950/70 border border-emerald-500/30 rounded-2xl p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-extrabold text-emerald-400">
                        🧾 Lịch Sử Đơn Hàng & Trạng Thái Giao Vận (Đồng bộ Shipper 3D & Tài Chính)
                      </h3>
                      <p className="text-[11px] text-slate-400">
                        Chuyển trạng thái sang “Đang giao hàng” để gọi Shipper 3D vào kho lấy hàng · Bấm “Hủy đơn” để tự động hoàn tồn kho & trừ quỹ Tab 4
                      </p>
                    </div>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-xs text-left">
                      <thead className="text-[11px] text-slate-400 border-b border-slate-800">
                        <tr>
                          <th className="py-2">Mã đơn / Thời gian</th>
                          <th>Khách hàng & Sản phẩm</th>
                          <th>Tổng tiền</th>
                          <th>Đã thu / Nợ</th>
                          <th>Trạng thái giao vận</th>
                          <th className="text-right">Thao tác</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800/70">
                        {orders.map((ord) => {
                          const isCancelled = ord.shippingStatus === 'Hủy / Hoàn trả';
                          return (
                            <tr key={ord.id} className={isCancelled ? 'opacity-55' : ''}>
                              <td className="py-2.5">
                                <div className="font-mono font-bold text-cyan-300">{ord.id}</div>
                                <div className="text-[10px] text-slate-400">{ord.createdAt}</div>
                              </td>
                              <td>
                                <div className="font-bold text-white">{ord.customerName}</div>
                                <div className="text-[10px] text-slate-400">
                                  {ord.items.map((it) => `${it.name} x${it.qty}`).join(', ')}
                                  {ord.voucherCode && (
                                    <span className="ml-1.5 px-1.5 py-0.2 rounded bg-amber-500/20 text-amber-300 font-bold">
                                      🎟️ {ord.voucherCode}
                                    </span>
                                  )}
                                </div>
                              </td>
                              <td className="font-bold text-emerald-400">{fmtVND(ord.total)}</td>
                              <td>
                                <div className="text-[11px] text-cyan-300">Thu: {fmtVND(ord.paid)}</div>
                                {ord.debt > 0 && (
                                  <div className="text-[10px] text-rose-400 font-bold">Nợ: {fmtVND(ord.debt)}</div>
                                )}
                              </td>
                              <td>
                                <select
                                  disabled={isCancelled}
                                  value={ord.shippingStatus ?? 'Đang đóng gói'}
                                  onChange={(e) => {
                                    const nextStatus = e.target.value as OrderShippingStatus;
                                    if (nextStatus === 'Hủy / Hoàn trả') {
                                      if (window.confirm(`Xác nhận hủy đơn ${ord.id}? Tồn kho và sổ quỹ sẽ tự hoàn lại!`)) {
                                        cancelOrder(ord.id);
                                        addNotification('info', `❌ Đã hủy đơn ${ord.id}, hoàn tồn kho & trừ doanh thu Tab 4!`);
                                      }
                                      return;
                                    }
                                    updateOrderShippingStatus(ord.id, nextStatus);
                                    if (nextStatus === 'Đang giao hàng') {
                                      spawnVisitor('SHIPPER', `Shipper (${ord.id})`, ord.id);
                                      addNotification('info', `📦 Shipper 3D đang đi vào Kho nhận đơn ${ord.id} đi giao!`);
                                    }
                                  }}
                                  className={`rounded-lg px-2 py-1 text-[11px] font-bold border ${
                                    ord.shippingStatus === 'Hoàn thành'
                                      ? 'bg-emerald-500/20 border-emerald-500/50 text-emerald-300'
                                      : ord.shippingStatus === 'Đang giao hàng'
                                      ? 'bg-amber-500/20 border-amber-500/50 text-amber-300'
                                      : isCancelled
                                      ? 'bg-red-500/20 border-red-500/50 text-red-300'
                                      : 'bg-slate-900 border-slate-700 text-cyan-300'
                                  }`}
                                >
                                  <option value="Đang đóng gói">📦 Đang đóng gói</option>
                                  <option value="Đang giao hàng">🚚 Đang giao hàng</option>
                                  <option value="Hoàn thành">✅ Hoàn thành</option>
                                  <option value="Hủy / Hoàn trả">❌ Hủy / Hoàn trả</option>
                                </select>
                              </td>
                              <td className="text-right space-x-1.5 whitespace-nowrap">
                                <button
                                  onClick={() => printInvoicePDF(ord, companyProfile)}
                                  className="px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-cyan-300 text-[11px] font-bold"
                                >
                                  🖨️ In lại
                                </button>
                                {!isCancelled && (
                                  <button
                                    onClick={() => {
                                      if (window.confirm(`Hủy đơn ${ord.id}? Tồn kho sẽ được cộng lại và quỹ sẽ hoàn tiền.`)) {
                                        cancelOrder(ord.id);
                                        addNotification('info', `❌ Đã hủy đơn ${ord.id} & hoàn tồn kho tự động!`);
                                      }
                                    }}
                                    className="px-2 py-1 rounded-lg bg-rose-500/20 hover:bg-rose-500 text-rose-300 hover:text-white text-[11px] font-bold"
                                  >
                                    Hủy đơn
                                  </button>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              {/* POS Terminal */}
              <div className="lg:col-span-6 bg-slate-950/60 border border-emerald-500/30 rounded-2xl p-4 space-y-3.5">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-bold text-emerald-400 flex items-center gap-2">
                    <ShoppingCart className="w-4 h-4" /> Quầy POS Bán Hàng / Báo Giá
                  </h3>
                  <select
                    value={orderType}
                    onChange={(e) => setOrderType(e.target.value as SalesOrder['type'])}
                    className="bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1 text-xs text-white"
                  >
                    <option value="POS">Đơn POS</option>
                    <option value="Báo giá">Báo giá</option>
                    <option value="Hóa đơn">Hóa đơn VAT</option>
                  </select>
                </div>

                <div>
                  <label className="text-[11px] text-slate-400 block mb-1">Khách hàng CRM</label>
                  <select
                    value={selectedCustId}
                    onChange={(e) => setSelectedCustId(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white"
                  >
                    {customers.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} ({c.company}) — Nợ: {fmtVND(c.debt)}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Quick Barcode / SKU Scanner */}
                <div className="flex items-center gap-1.5 p-2 rounded-xl bg-slate-900/90 border border-cyan-500/35">
                  <span className="text-xs shrink-0">📷</span>
                  <input
                    value={barcodeInput}
                    onChange={(e) => setBarcodeInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleBarcodeQuickAdd(barcodeInput);
                      }
                    }}
                    list="sku-barcode-list"
                    placeholder="Quét mã vạch / gõ nhanh SKU (VD: CLAW-ENT, POS-TERM) rồi Enter..."
                    className="flex-1 bg-transparent text-xs text-white placeholder-slate-400 focus:outline-none"
                  />
                  <datalist id="sku-barcode-list">
                    {products.map((p) => (
                      <option key={p.id} value={p.sku}>
                        {p.name}
                      </option>
                    ))}
                  </datalist>
                  <button
                    onClick={() => handleBarcodeQuickAdd(barcodeInput)}
                    className="px-2.5 py-1 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 text-[11px] font-extrabold shrink-0"
                  >
                    Quét +1
                  </button>
                </div>

                {/* Product Catalog Picker */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-[11px] text-slate-400">
                    <span>Danh mục Sản phẩm / Dịch vụ</span>
                    <button
                      onClick={() => setShowNewProd((v) => !v)}
                      className="text-emerald-400 hover:underline font-semibold"
                    >
                      + Thêm mã hàng
                    </button>
                  </div>
                  {showNewProd && (
                    <div className="p-2.5 rounded-xl bg-slate-900 border border-emerald-500/40 space-y-2">
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                        <input
                          value={newSku}
                          onChange={(e) => setNewSku(e.target.value)}
                          placeholder="Mã SKU"
                          className="bg-slate-950 border border-slate-700 rounded-lg px-2 py-1 text-xs text-white"
                        />
                        <input
                          value={newProdName}
                          onChange={(e) => setNewProdName(e.target.value)}
                          placeholder="Tên sản phẩm"
                          className="bg-slate-950 border border-slate-700 rounded-lg px-2 py-1 text-xs text-white"
                        />
                        <select
                          value={newProdCategory}
                          onChange={(e) => setNewProdCategory(e.target.value as ProductItem['category'])}
                          className="bg-slate-950 border border-slate-700 rounded-lg px-2 py-1 text-xs text-white"
                        >
                          <option value="Phần mềm & AI">Phần mềm & AI</option>
                          <option value="Phần cứng & Thiết bị">Phần cứng & Thiết bị</option>
                          <option value="Dịch vụ Triển khai">Dịch vụ Triển khai</option>
                          <option value="Phụ kiện & Mở rộng">Phụ kiện & Mở rộng</option>
                        </select>
                        <input
                          type="number"
                          value={newProdPrice}
                          onChange={(e) => setNewProdPrice(e.target.value)}
                          placeholder="Giá bán"
                          className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2 py-1 text-xs text-white"
                        />
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <label className="cursor-pointer px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-[11px] text-cyan-300 font-semibold">
                          {newProdImg ? '✅ Đã chọn ảnh sản phẩm' : '🖼️ Upload ảnh SP (tùy chọn)'}
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={(e) => {
                              const file = e.target.files?.[0];
                              if (!file) return;
                              const reader = new FileReader();
                              reader.onload = () => setNewProdImg(String(reader.result || ''));
                              reader.readAsDataURL(file);
                            }}
                          />
                        </label>
                        <button
                          onClick={() => {
                            if (!newSku.trim() || !newProdName.trim()) return;
                            const price = Number(newProdPrice) || 1000000;
                            addProduct(
                              newSku,
                              newProdName,
                              price,
                              Math.round(price * 0.45),
                              10,
                              newProdCategory,
                              newProdImg || undefined
                            );
                            setNewSku('');
                            setNewProdName('');
                            setNewProdImg('');
                            setShowNewProd(false);
                          }}
                          className="px-3 py-1 rounded-lg bg-emerald-500 text-slate-950 font-bold text-xs"
                        >
                          Lưu mã hàng
                        </button>
                      </div>
                    </div>
                  )}
                  <div className="max-h-40 overflow-y-auto space-y-1.5">
                    {products.map((p) => (
                      <div
                        key={p.id}
                        className="flex items-center justify-between gap-2 p-2 rounded-xl bg-slate-900 border border-slate-800 text-xs"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          {p.imageUrl && (
                            <img
                              src={p.imageUrl}
                              alt={p.name}
                              className="w-11 h-8 rounded-lg object-cover border border-slate-700 shrink-0"
                            />
                          )}
                          <div className="min-w-0">
                            <div className="font-semibold text-white truncate">{p.name}</div>
                            <div className="text-[10px] text-slate-400">
                              <span className="font-mono text-cyan-400">{p.sku}</span> · {fmtVND(p.price)} · Tồn:{' '}
                              <span className={p.stock <= 5 ? 'text-red-400 font-bold' : 'text-emerald-400'}>
                                {p.stock}
                              </span>
                            </div>
                          </div>
                        </div>
                        <button
                          onClick={() => {
                            setCart((prev) => {
                              const found = prev.find((x) => x.productId === p.id);
                              if (found) return prev.map((x) => (x.productId === p.id ? { ...x, qty: x.qty + 1 } : x));
                              return [...prev, { productId: p.id, qty: 1 }];
                            });
                          }}
                          className="px-2.5 py-1 rounded-lg bg-emerald-500/20 text-emerald-300 hover:bg-emerald-500 hover:text-slate-950 font-semibold transition shrink-0"
                        >
                          + Chọn
                        </button>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Active Cart with +/- & Remove */}
                <div className="p-3 rounded-xl bg-slate-900 border border-slate-800 space-y-2.5">
                  <div className="text-xs font-bold text-slate-200 flex justify-between">
                    <span>Giỏ hàng ({cart.length} món)</span>
                    <span className="text-emerald-400">{fmtVND(cartTotal)}</span>
                  </div>
                  {cart.map((item) => {
                    const prod = products.find((p) => p.id === item.productId);
                    if (!prod) return null;
                    return (
                      <div key={item.productId} className="flex items-center justify-between text-[11px] bg-slate-950/70 px-2.5 py-1.5 rounded-lg">
                        <span className="text-slate-200 truncate max-w-[170px]">{prod.name}</span>
                        <div className="flex items-center gap-1.5">
                          <button
                            onClick={() =>
                              setCart((prev) =>
                                prev
                                  .map((x) => (x.productId === item.productId ? { ...x, qty: x.qty - 1 } : x))
                                  .filter((x) => x.qty > 0)
                              )
                            }
                            className="p-0.5 rounded bg-slate-800 hover:bg-slate-700"
                          >
                            <Minus className="w-3 h-3" />
                          </button>
                          <span className="w-5 text-center font-bold text-white">{item.qty}</span>
                          <button
                            onClick={() =>
                              setCart((prev) =>
                                prev.map((x) => (x.productId === item.productId ? { ...x, qty: x.qty + 1 } : x))
                              )
                            }
                            className="p-0.5 rounded bg-slate-800 hover:bg-slate-700"
                          >
                            <Plus className="w-3 h-3" />
                          </button>
                          <button
                            onClick={() => setCart((prev) => prev.filter((x) => x.productId !== item.productId))}
                            className="p-0.5 text-rose-400 hover:text-rose-300 ml-1"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                    );
                  })}

                  <div className="grid grid-cols-2 gap-2 pt-1">
                    <div>
                      <label className="text-[10px] text-slate-400 block">Chiết khấu (%)</label>
                      <input
                        type="number"
                        min={0}
                        max={50}
                        value={discountPct}
                        onChange={(e) => setDiscountPct(Number(e.target.value) || 0)}
                        className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2 py-1 text-xs text-white"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] text-slate-400 block">Hình thức</label>
                      <select
                        value={payMethod}
                        onChange={(e) => setPayMethod(e.target.value as SalesOrder['paymentMethod'])}
                        className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2 py-1 text-xs text-white"
                      >
                        <option value="Chuyển khoản">Chuyển khoản</option>
                        <option value="Tiền mặt">Tiền mặt</option>
                        <option value="Công nợ">Ghi Công nợ</option>
                      </select>
                    </div>
                  </div>

                  {/* Voucher Code Box */}
                  <div className="space-y-1">
                    <div className="flex items-center gap-1.5">
                      <input
                        value={voucherInput}
                        onChange={(e) => setVoucherInput(e.target.value)}
                        placeholder="Mã giảm giá (CLAW10, VIP500K, SALE20)..."
                        className="flex-1 bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1 text-xs text-white uppercase"
                      />
                      <button
                        onClick={() => applyVoucherCode(voucherInput)}
                        className="px-2.5 py-1 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-[11px]"
                      >
                        Áp mã
                      </button>
                    </div>
                    <div className="flex items-center gap-1.5 flex-wrap text-[10px]">
                      {(['CLAW10', 'VIP500K', 'SALE20'] as const).map((code) => (
                        <button
                          key={code}
                          onClick={() => applyVoucherCode(code)}
                          className={`px-1.5 py-0.5 rounded font-mono font-bold ${
                            appliedVoucher?.code === code
                              ? 'bg-emerald-500 text-slate-950'
                              : 'bg-slate-800 text-amber-300 hover:bg-slate-700'
                          }`}
                        >
                          🎟️ {code}
                        </button>
                      ))}
                      {appliedVoucher && (
                        <span className="text-emerald-400 font-bold">
                          -{fmtVND(voucherDiscountAmount)}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* VietQR Automatic Bank Transfer Panel (Real MB Bank 0798431026 VietQR) */}
                  {payMethod === 'Chuyển khoản' && cartTotal > 0 && (
                    <div className="p-2.5 rounded-xl bg-emerald-950/45 border border-emerald-500/40 flex items-center gap-3">
                      <img
                        src={`https://img.vietqr.io/image/MB-0798431026-compact2.png?amount=${Math.round(cartTotal)}&addInfo=${encodeURIComponent(`CLAW3D ${qrMemoCode}`)}&accountName=${encodeURIComponent(companyProfile.name || 'CLAW3D CORP HQ')}`}
                        onError={(e) => {
                          (e.currentTarget as HTMLImageElement).src = generateVietQrSvgUrl(cartTotal, `CLAW3D ${qrMemoCode}`);
                        }}
                        alt="VietQR MB Bank 0798431026"
                        className="w-24 h-24 rounded-xl bg-white p-1 shrink-0 shadow-lg object-contain"
                      />
                      <div className="flex-1 text-[11px] space-y-1 min-w-0">
                        <div className="font-extrabold text-emerald-300">🏦 VietQR MB Bank · 0798431026</div>
                        <div className="text-slate-200">
                          Số tiền: <b className="text-amber-300">{fmtVND(cartTotal)}</b>
                        </div>
                        <div className="text-slate-300 truncate">
                          Nội dung: <code className="text-cyan-300 font-bold">CLAW3D {qrMemoCode}</code>
                        </div>
                        <button
                          onClick={() => {
                            setPaidInput(String(cartTotal));
                            handleCheckout(cartTotal);
                          }}
                          className="mt-1 px-2.5 py-1 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-[11px] transition"
                        >
                          ✅ Xác nhận đã nhận tiền
                        </button>
                      </div>
                    </div>
                  )}

                  {payMethod !== 'Công nợ' && (
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] text-slate-400 shrink-0">Khách trả:</span>
                      <input
                        type="number"
                        value={paidInput}
                        onChange={(e) => setPaidInput(e.target.value)}
                        className="flex-1 bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1 text-xs text-white"
                      />
                      <button
                        onClick={() => setPaidInput(String(cartTotal))}
                        className="px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-[10px] text-cyan-300 font-semibold"
                      >
                        Trả đủ
                      </button>
                    </div>
                  )}

                  <button
                    onClick={() => handleCheckout()}
                    className="w-full py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-xs transition"
                  >
                    Chốt Đơn ({fmtVND(cartTotal)}) & Báo @CFO / Kho 3D
                  </button>
                </div>

                {previewOrder && (
                  <div className="p-3 rounded-xl bg-white text-slate-900 text-xs space-y-1 shadow-xl">
                    <div className="flex items-center justify-between font-bold border-b pb-1">
                      <span>
                        {companyProfile.name} · {previewOrder.type.toUpperCase()} #{previewOrder.id}
                      </span>
                      <button
                        onClick={() => printInvoicePDF(previewOrder, companyProfile)}
                        className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold"
                      >
                        <Printer className="w-3.5 h-3.5" /> 🖨️ In Hóa Đơn / PDF
                      </button>
                    </div>
                    <div>
                      Khách: <b>{previewOrder.customerName}</b> ({previewOrder.paymentMethod})
                    </div>
                    <div>
                      Tổng: <b>{fmtVND(previewOrder.total)}</b> · Đã thu: {fmtVND(previewOrder.paid)} · Công nợ:{' '}
                      <b className="text-red-600">{fmtVND(previewOrder.debt)}</b>
                    </div>
                  </div>
                )}
              </div>

              {/* Warehouse & Inventory Ledger */}
              <div className="lg:col-span-6 space-y-4">
                <div className="bg-slate-950/60 border border-emerald-500/30 rounded-2xl p-4 space-y-3">
                  {/* Warehouse Header & Bulk Auto-Restock */}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-sm font-bold text-white flex items-center gap-2">
                      <PackageCheck className="w-4 h-4 text-emerald-400" /> Kho Hàng 3D ({products.length} SKU)
                    </h3>
                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => {
                          const res = bulkRestockLowStock();
                          if (res.count > 0) {
                            addNotification(
                              'success',
                              `📦 Nhập lô tự động +15 cho ${res.count} mã sắp hết (Chi -${fmtVND(res.totalCost)} bên Tab Tài chính)!`
                            );
                          } else {
                            addNotification('info', '✅ Toàn bộ kho đều đang đủ hàng (> 5 tồn).');
                          }
                        }}
                        className="px-2.5 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-[11px] font-extrabold transition"
                      >
                        📦 Nhập lô hàng tự động
                      </button>
                      <button
                        onClick={handleStockCheck}
                        className="px-2.5 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-[11px] font-bold transition"
                      >
                        🔍 Kiểm Kho 3D
                      </button>
                    </div>
                  </div>

                  {/* Quick Warehouse KPI Summary */}
                  <div className="grid grid-cols-3 gap-2 text-center">
                    <div className="p-2 rounded-xl bg-slate-900 border border-slate-800">
                      <div className="text-[10px] text-slate-400">Tổng số SKU</div>
                      <div className="text-sm font-black text-white">{products.length}</div>
                    </div>
                    <div className="p-2 rounded-xl bg-slate-900 border border-slate-800">
                      <div className="text-[10px] text-slate-400">Giá trị tồn kho</div>
                      <div className="text-xs font-black text-cyan-400 mt-0.5">{fmtVND(totalStockValue)}</div>
                    </div>
                    <div className="p-2 rounded-xl bg-slate-900 border border-slate-800">
                      <div className="text-[10px] text-slate-400">Sắp hết (≤ 5)</div>
                      <div className="text-sm font-black text-red-400">
                        {products.filter((p) => p.stock <= 5).length}
                      </div>
                    </div>
                  </div>

                  {/* Search + Category Filter + Stock Status Filter */}
                  <div className="space-y-2">
                    <div className="flex gap-2">
                      <div className="flex-1 flex items-center gap-1.5 bg-slate-900 border border-slate-700 rounded-xl px-2.5 py-1">
                        <Search className="w-3.5 h-3.5 text-slate-400" />
                        <input
                          value={whSearch}
                          onChange={(e) => setWhSearch(e.target.value)}
                          placeholder="Tìm theo tên hoặc mã SKU..."
                          className="w-full bg-transparent text-xs text-white focus:outline-none"
                        />
                      </div>
                      <select
                        value={whStatusFilter}
                        onChange={(e) => setWhStatusFilter(e.target.value as 'ALL' | 'LOW' | 'HIGH')}
                        className="bg-slate-900 border border-slate-700 rounded-xl px-2 py-1 text-[11px] text-white"
                      >
                        <option value="ALL">Tất cả trạng thái</option>
                        <option value="LOW">🔴 Sắp hết (≤ 5)</option>
                        <option value="HIGH">🟢 Tồn nhiều (&gt; 5)</option>
                      </select>
                    </div>
                    <div className="flex gap-1 overflow-x-auto pb-0.5">
                      {(
                        [
                          'ALL',
                          'Phần mềm & AI',
                          'Phần cứng & Thiết bị',
                          'Dịch vụ Triển khai',
                          'Phụ kiện & Mở rộng',
                        ] as const
                      ).map((cat) => (
                        <button
                          key={cat}
                          onClick={() => setWhCatFilter(cat)}
                          className={`px-2 py-1 rounded-lg text-[10px] font-bold whitespace-nowrap transition ${
                            whCatFilter === cat ? 'bg-emerald-500 text-slate-950' : 'bg-slate-800 text-slate-300'
                          }`}
                        >
                          {cat === 'ALL' ? 'Tất cả danh mục' : cat}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Filtered Products List with Inline Edit & Delete */}
                  <div className="max-h-60 overflow-y-auto space-y-1.5">
                    {products
                      .filter((p) => {
                        if (whCatFilter !== 'ALL' && p.category !== whCatFilter) return false;
                        if (whStatusFilter === 'LOW' && p.stock > 5) return false;
                        if (whStatusFilter === 'HIGH' && p.stock <= 5) return false;
                        if (
                          whSearch.trim() &&
                          !p.name.toLowerCase().includes(whSearch.toLowerCase()) &&
                          !p.sku.toLowerCase().includes(whSearch.toLowerCase())
                        ) {
                          return false;
                        }
                        return true;
                      })
                      .map((p) => (
                        <div
                          key={p.id}
                          className="p-2 rounded-xl bg-slate-900 border border-slate-800 text-xs space-y-1.5"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2 min-w-0">
                              {p.imageUrl && (
                                <img
                                  src={p.imageUrl}
                                  alt={p.name}
                                  className="w-11 h-8 rounded-lg object-cover border border-slate-700 shrink-0"
                                />
                              )}
                              <div className="min-w-0">
                                <span className="font-mono text-cyan-400 mr-1.5 text-[10px]">{p.sku}</span>
                                <span className="text-white font-semibold">{p.name}</span>
                                <div className="text-[10px] text-slate-400">
                                  {p.category} · Bán: <b className="text-emerald-300">{fmtVND(p.price)}</b>
                                </div>
                              </div>
                            </div>
                            <div className="flex items-center gap-1 shrink-0">
                              <span
                                className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                  p.stock <= 5 ? 'bg-red-500/20 text-red-400' : 'bg-emerald-500/20 text-emerald-400'
                                }`}
                              >
                                Tồn: {p.stock}
                              </span>
                              <button
                                onClick={() => restockProduct(p.id, 10, true)}
                                className="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-cyan-300 text-[10px] font-semibold"
                                title="Nhập +10 và tự trừ quỹ bên Tab Tài chính"
                              >
                                +10
                              </button>
                              <button
                                onClick={() => {
                                  setEditingProdId(editingProdId === p.id ? null : p.id);
                                  setEditPrice(String(p.price));
                                  setEditStock(String(p.stock));
                                  setEditImg(p.imageUrl || '');
                                }}
                                className="p-1 rounded text-slate-400 hover:text-amber-300 hover:bg-slate-800"
                                title="Sửa giá / tồn kho / ảnh"
                              >
                                <Pencil className="w-3 h-3" />
                              </button>
                              <button
                                onClick={() => deleteProduct(p.id)}
                                className="p-1 rounded text-slate-500 hover:text-rose-400 hover:bg-slate-800"
                                title="Xóa mã hàng"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            </div>
                          </div>
                          {editingProdId === p.id && (
                            <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-slate-800">
                              <input
                                type="number"
                                value={editPrice}
                                onChange={(e) => setEditPrice(e.target.value)}
                                className="w-28 bg-slate-950 border border-slate-700 rounded px-2 py-0.5 text-[11px] text-white"
                                placeholder="Giá bán"
                              />
                              <input
                                type="number"
                                value={editStock}
                                onChange={(e) => setEditStock(e.target.value)}
                                className="w-16 bg-slate-950 border border-slate-700 rounded px-2 py-0.5 text-[11px] text-white"
                                placeholder="Tồn"
                              />
                              <label className="cursor-pointer px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-cyan-300 text-[10px] font-bold">
                                🖼️ Đổi ảnh
                                <input
                                  type="file"
                                  accept="image/*"
                                  className="hidden"
                                  onChange={(e) => {
                                    const file = e.target.files?.[0];
                                    if (!file) return;
                                    const reader = new FileReader();
                                    reader.onload = () => setEditImg(String(reader.result || ''));
                                    reader.readAsDataURL(file);
                                  }}
                                />
                              </label>
                              <button
                                onClick={() => {
                                  updateProduct(p.id, {
                                    price: Number(editPrice) || p.price,
                                    stock: Math.max(0, Number(editStock) || 0),
                                    imageUrl: editImg || p.imageUrl,
                                  });
                                  setEditingProdId(null);
                                }}
                                className="px-2 py-0.5 rounded bg-emerald-500 text-slate-950 font-bold text-[10px]"
                              >
                                Lưu
                              </button>
                            </div>
                          )}
                        </div>
                      ))}
                  </div>
                </div>

                {/* Inventory Ledger (Sổ Kho) */}
                <div className="bg-slate-950/60 border border-slate-800 rounded-2xl p-4 space-y-2">
                  <h4 className="text-xs font-bold text-slate-300">Sổ Kho & Lịch Sử Xuất / Nhập</h4>
                  <div className="max-h-36 overflow-y-auto space-y-1.5">
                    {inventoryLogs.map((l) => (
                      <div key={l.id} className="flex items-center justify-between p-2 rounded-xl bg-slate-900 text-[11px]">
                        <div>
                          <span
                            className={`font-bold mr-1.5 ${
                              l.type === 'NHẬP KHO'
                                ? 'text-emerald-400'
                                : l.type === 'XUẤT BÁN'
                                ? 'text-amber-400'
                                : 'text-cyan-400'
                            }`}
                          >
                            [{l.type}]
                          </span>
                          <span className="text-slate-200">{l.productName}</span>
                          <span className="text-slate-500 ml-1.5">({l.note})</span>
                        </div>
                        <span className="font-mono text-slate-300 shrink-0">
                          {l.qtyChange > 0 ? `+${l.qtyChange}` : l.qtyChange} · {l.time}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
              )}
            </div>
          )}

          {/* 2. KHÁCH HÀNG CRM & CHAT ĐA KÊNH */}
          {activeModule === 'CRM' && (
            <>
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              <div className="lg:col-span-7 space-y-4">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <h3 className="text-sm font-bold text-blue-400">CRM Pipeline & Quản Lý Công Nợ Khách</h3>
                  <button
                    onClick={() => triggerBusinessEvent('REMARKETING_TRIGGERED')}
                    className="px-3 py-1.5 rounded-xl bg-blue-500 hover:bg-blue-400 text-white text-xs font-bold transition"
                  >
                    📣 Chăm sóc lại Khách chưa chốt (@CS → @CMO)
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                  <input
                    value={newCustName}
                    onChange={(e) => setNewCustName(e.target.value)}
                    placeholder="Họ tên khách..."
                    className="bg-slate-950 border border-slate-700 rounded-xl px-3 py-1.5 text-xs text-white"
                  />
                  <input
                    value={newCustPhone}
                    onChange={(e) => setNewCustPhone(e.target.value)}
                    placeholder="Số điện thoại..."
                    className="bg-slate-950 border border-slate-700 rounded-xl px-3 py-1.5 text-xs text-white"
                  />
                  <input
                    value={newCustComp}
                    onChange={(e) => setNewCustComp(e.target.value)}
                    placeholder="Tên công ty..."
                    className="bg-slate-950 border border-slate-700 rounded-xl px-3 py-1.5 text-xs text-white"
                  />
                  <button
                    onClick={() => {
                      if (!newCustName.trim()) return;
                      addCustomer(newCustName, newCustPhone || '0900 000 000', newCustComp || 'Khách lẻ');
                      setNewCustName('');
                      setNewCustPhone('');
                      setNewCustComp('');
                    }}
                    className="px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold"
                  >
                    + Thêm Khách
                  </button>
                </div>

                <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5">
                  {(['Mới', 'Đang tư vấn', 'Báo giá', 'Chốt'] as CustomerItem['stage'][]).map((stage) => (
                    <div key={stage} className="bg-slate-950/70 border border-slate-800 rounded-xl p-2.5 space-y-2">
                      <div className="text-xs font-bold text-blue-300 border-b border-slate-800 pb-1 flex justify-between">
                        <span>{stage}</span>
                        <span className="text-[10px] text-slate-400">
                          {customers.filter((c) => c.stage === stage).length}
                        </span>
                      </div>
                      {customers
                        .filter((c) => c.stage === stage)
                        .map((c) => (
                          <div key={c.id} className="p-2 rounded-lg bg-slate-900 border border-slate-800 text-[11px] space-y-1">
                            <div className="flex items-start justify-between gap-1">
                              <div className="font-bold text-white leading-tight">{c.name}</div>
                              <button
                                onClick={() => deleteCustomer(c.id)}
                                className="text-slate-500 hover:text-rose-400 p-0.5"
                                title="Xóa khách hàng"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            </div>
                            <div className="text-slate-400 text-[10px]">{c.company} · {c.phone}</div>
                            {c.debt > 0 && (
                              <div className="flex items-center justify-between pt-0.5">
                                <span className="text-rose-400 font-bold text-[10px]">Nợ: {fmtVND(c.debt)}</span>
                                <button
                                  onClick={() => handleCollectDebt(c)}
                                  className="px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 hover:bg-emerald-500 hover:text-slate-950 text-[9px] font-bold"
                                >
                                  Thu nợ
                                </button>
                              </div>
                            )}
                            <select
                              value={c.stage}
                              onChange={(e) => moveCustomerStage(c.id, e.target.value as CustomerItem['stage'])}
                              className="w-full bg-slate-800 text-[10px] text-slate-200 rounded px-1 py-0.5 mt-1"
                            >
                              <option value="Mới">Mới</option>
                              <option value="Đang tư vấn">Đang tư vấn</option>
                              <option value="Báo giá">Báo giá</option>
                              <option value="Chốt">Chốt</option>
                            </select>
                          </div>
                        ))}
                    </div>
                  ))}
                </div>
              </div>

              {/* Omnichannel Chat */}
              <div className="lg:col-span-5 bg-slate-950/70 border border-blue-500/30 rounded-2xl p-4 flex flex-col h-[450px]">
                <div className="flex items-center justify-between mb-2">
                  <h3 className="text-sm font-bold text-blue-400">Hộp Chat Đa Kênh (FB / Zalo / Web)</h3>
                  {activeChat && (
                    <select
                      value={activeChat.assignedTo}
                      onChange={(e) => assignChatAgent(activeChat.id, e.target.value as AgentRole)}
                      className="bg-slate-900 border border-slate-700 rounded-lg px-2 py-0.5 text-[11px] text-cyan-300"
                    >
                      <option value="@CS">Giao @CS</option>
                      <option value="@Sales">Giao @Sales</option>
                      <option value="@CMO">Giao @CMO</option>
                    </select>
                  )}
                </div>

                <div className="flex gap-1.5 mb-2.5 overflow-x-auto">
                  {chats.map((ch) => (
                    <button
                      key={ch.id}
                      onClick={() => setSelectedChatId(ch.id)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold whitespace-nowrap ${
                        selectedChatId === ch.id ? 'bg-blue-500 text-white' : 'bg-slate-800 text-slate-300'
                      }`}
                    >
                      [{ch.channel}] {ch.customerName}
                    </button>
                  ))}
                </div>

                {activeChat && (
                  <>
                    <div className="flex-1 overflow-y-auto space-y-2 p-2.5 bg-slate-900/70 rounded-xl">
                      {activeChat.messages.map((m, i) => (
                        <div
                          key={i}
                          className={`p-2 rounded-xl text-xs max-w-[85%] ${
                            m.sender === 'Agent' ? 'ml-auto bg-blue-600 text-white' : 'bg-slate-800 text-slate-200'
                          }`}
                        >
                          <div className="text-[10px] opacity-75 mb-0.5">
                            {m.sender} · {m.time}
                          </div>
                          {m.text}
                        </div>
                      ))}
                    </div>
                    <div className="pt-2 space-y-2">
                      <div className="flex items-center justify-between">
                        <button
                          onClick={() =>
                            setChatReply(
                              `Dạ chào ${activeChat.customerName}! ${companyProfile.name} hiện có gói Enterprise 15tr/năm tặng kèm AI CSKH đa kênh. Em gửi anh/chị báo giá chi tiết ngay ạ!`
                            )
                          }
                          className="flex items-center gap-1 text-[11px] text-cyan-400 hover:underline font-semibold"
                        >
                          <Sparkles className="w-3.5 h-3.5" /> AI Gợi ý câu trả lời
                        </button>
                        <button
                          onClick={() => openBusinessOS('SALES')}
                          className="text-[11px] text-emerald-400 hover:underline font-semibold"
                        >
                          → Tạo đơn POS
                        </button>
                      </div>
                      <div className="flex gap-2">
                        <input
                          value={chatReply}
                          onChange={(e) => setChatReply(e.target.value)}
                          placeholder="Nhập tin nhắn trả lời khách..."
                          className="flex-1 bg-slate-900 border border-slate-700 rounded-xl px-3 py-1.5 text-xs text-white"
                        />
                        <button
                          onClick={() => {
                            if (!chatReply.trim()) return;
                            replyChat(activeChat.id, chatReply);
                            setChatReply('');
                          }}
                          className="px-3 py-1.5 rounded-xl bg-blue-500 text-white text-xs font-bold"
                        >
                          <Send className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </>
                )}
              </div>
            </div>

            <div className="mt-4">
              <OmnichannelInboxCard />
            </div>
            </>
          )}

          {/* 3. MARKETING & STUDIO VIDEO AI */}
          {activeModule === 'MARKETING' && (
            <div className="space-y-4">
              {/* Sub-tab Switcher */}
              <div className="flex flex-wrap items-center gap-2">
                <button
                  onClick={() => setMktSubTab('AI_STUDIO')}
                  className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-extrabold transition ${
                    mktSubTab === 'AI_STUDIO'
                      ? 'bg-gradient-to-r from-rose-500 to-amber-500 text-white shadow-lg'
                      : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                  }`}
                >
                  <Sparkles className="w-4 h-4" />
                  ✨ AI Video Studio
                </button>
                <button
                  onClick={() => setMktSubTab('VIDEO_STUDIO')}
                  className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-extrabold transition ${
                    mktSubTab === 'VIDEO_STUDIO'
                      ? 'bg-rose-500 text-white shadow-lg'
                      : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                  }`}
                >
                  <Film className="w-4 h-4" />
                  🎬 Trình Dựng & Thư viện ({marketingVideos.length})
                </button>
                <button
                  onClick={() => setMktSubTab('CAMPAIGNS')}
                  className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition ${
                    mktSubTab === 'CAMPAIGNS'
                      ? 'bg-rose-500 text-white shadow-lg'
                      : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                  }`}
                >
                  <Megaphone className="w-4 h-4" />
                  Chiến dịch & AI Research
                </button>
              </div>

              {mktSubTab === 'AI_STUDIO' ? (
                <AIVideoStudio />
              ) : mktSubTab === 'VIDEO_STUDIO' ? (
                <ProVideoStudio />
              ) : (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                  <div className="lg:col-span-6 bg-slate-950/60 border border-rose-500/30 rounded-2xl p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <h3 className="text-sm font-bold text-rose-400">Viết Marketing & Studio Ảnh AI</h3>
                      <button
                        onClick={() => {
                          const topProd = products[0];
                          setMktTitle(`Chiến dịch bùng nổ: ${topProd?.name ?? companyProfile.name}`);
                          setMktContent(
                            `🔥 [HOOK 3s] Doanh nghiệp bạn đã có văn phòng AI 3D tự chốt đơn & kiểm kho chưa?\n✅ ${topProd?.name} chỉ ${fmtVND(topProd?.price ?? 15000000)}\n👉 Inbox ngay để trải nghiệm bản demo trực tiếp!`
                          );
                        }}
                        className="text-[11px] text-amber-300 hover:underline flex items-center gap-1 font-semibold"
                      >
                        <Sparkles className="w-3.5 h-3.5" /> AI Viết Kịch Bản Tự Động
                      </button>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <select
                        value={mktFormat}
                        onChange={(e) => setMktFormat(e.target.value as MarketingCampaign['format'])}
                        className="bg-slate-900 border border-slate-700 rounded-xl px-3 py-1.5 text-xs text-white"
                      >
                        <option value="Video ngắn">Video ngắn (TikTok/Reels)</option>
                        <option value="Bài quảng cáo">Bài quảng cáo Facebook</option>
                        <option value="Carousel">Carousel ảnh trượt</option>
                      </select>
                      <select
                        value={mktChannel}
                        onChange={(e) => setMktChannel(e.target.value as MarketingCampaign['channel'])}
                        className="bg-slate-900 border border-slate-700 rounded-xl px-3 py-1.5 text-xs text-white"
                      >
                        <option value="TikTok">TikTok</option>
                        <option value="Facebook">Facebook</option>
                        <option value="LinkedIn">LinkedIn</option>
                      </select>
                    </div>

                    <input
                      value={mktTitle}
                      onChange={(e) => setMktTitle(e.target.value)}
                      placeholder="Tiêu đề chiến dịch..."
                      className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white"
                    />
                    <textarea
                      rows={3}
                      value={mktContent}
                      onChange={(e) => setMktContent(e.target.value)}
                      placeholder="Nội dung bài đăng / kịch bản video..."
                      className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white"
                    />
                    <input
                      value={mktPrompt}
                      onChange={(e) => setMktPrompt(e.target.value)}
                      placeholder="Prompt tạo Ảnh AI Banner..."
                      className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white"
                    />

                    <div className="flex gap-2">
                      <button
                        onClick={() => setGeneratedBanner(true)}
                        className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-rose-300 text-xs font-bold flex items-center gap-1.5"
                      >
                        <Sparkles className="w-3.5 h-3.5" /> Tạo Ảnh AI Banner
                      </button>
                      <button
                        onClick={() => {
                          if (!mktTitle.trim()) return;
                          addCampaign({
                            title: mktTitle,
                            format: mktFormat,
                            channel: mktChannel,
                            scheduleTime: '20:00 Hôm nay',
                            content: mktContent || 'Nội dung sinh tự động bởi @CMO',
                            imagePrompt: mktPrompt,
                            status: 'Đã lên lịch',
                          });
                          sendCommand(`@CMO đã lên lịch chiến dịch "${mktTitle}" trên ${mktChannel}`);
                          setMktTitle('');
                          setMktContent('');
                        }}
                        className="flex-1 py-2 rounded-xl bg-rose-500 hover:bg-rose-400 text-white text-xs font-bold"
                      >
                        + Lên Lịch Đăng Bài
                      </button>
                    </div>

                    {generatedBanner && (
                      <div className="p-4 rounded-2xl bg-gradient-to-r from-rose-600 via-amber-500 to-cyan-500 text-white shadow-xl">
                        <div className="text-[10px] uppercase tracking-wider opacity-90">AI Studio Banner Preview</div>
                        <div className="text-base font-black mt-1">{mktTitle || `${companyProfile.name} — GIẢM 20% RA MẮT`}</div>
                        <div className="text-xs opacity-90 mt-1">{mktPrompt}</div>
                      </div>
                    )}
                  </div>

                  <div className="lg:col-span-6 space-y-4">
                    <div className="bg-slate-950/60 border border-rose-500/30 rounded-2xl p-4 space-y-2.5">
                      <h3 className="text-sm font-bold text-rose-400">Lịch Đăng Bài & Trạng Thái (Click đổi trạng thái)</h3>
                      {campaigns.map((c) => (
                        <div key={c.id} className="p-3 rounded-xl bg-slate-900 border border-slate-800 text-xs space-y-1">
                          <div className="flex justify-between items-center font-bold text-white">
                            <span>{c.title}</span>
                            <button
                              onClick={() => cycleCampaignStatus(c.id)}
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                c.status === 'Đã đăng'
                                  ? 'bg-emerald-500/20 text-emerald-400'
                                  : c.status === 'Đã lên lịch'
                                  ? 'bg-amber-500/20 text-amber-300'
                                  : 'bg-slate-800 text-slate-300'
                              }`}
                            >
                              {c.status}
                            </button>
                          </div>
                          <p className="text-[11px] text-slate-300 whitespace-pre-line">{c.content}</p>
                          <div className="text-[10px] text-slate-400">
                            {c.channel} · {c.format} · {c.scheduleTime}
                          </div>
                        </div>
                      ))}
                    </div>

                    <div className="bg-slate-950/60 border border-rose-500/30 rounded-2xl p-4 space-y-2">
                      <h3 className="text-sm font-bold text-rose-400">AI Research & Khung Giờ Vàng</h3>
                      <div className="p-2.5 rounded-xl bg-slate-900 text-xs text-slate-300">
                        <b className="text-amber-300">🔥 Trend:</b> Video POV “Chủ tịch đi dạo trong trụ sở AI 3D” đạt 68% retention.
                      </div>
                      <div className="p-2.5 rounded-xl bg-slate-900 text-xs text-slate-300">
                        <b className="text-cyan-300">⏰ Khung giờ vàng:</b> 11:30–12:30 (LinkedIn/FB B2B) · 20:00–21:30 (TikTok).
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* 4. TIỀN & BÁO CÁO — TRUNG TÂM TÀI CHÍNH & THU NỢ */}
          {activeModule === 'FINANCE' && (
            <div className="space-y-5">
              {/* 4 Prominent Financial KPI Cards */}
              {(() => {
                const netProfit = totalThu - totalChi;
                const totalPayroll = staff.reduce((s, st) => s + calcStaffNetSalary(st).net, 0);
                const filteredCash = cashbook.filter((c) => cashFilter === 'ALL' || c.type === cashFilter);
                const chartDays = [
                  { day: 'T2', thu: 18, chi: 6 },
                  { day: 'T3', thu: 24, chi: 9 },
                  { day: 'T4', thu: 15, chi: 7 },
                  { day: 'T5', thu: 32, chi: 11 },
                  { day: 'T6', thu: 28, chi: 10 },
                  {
                    day: 'Hôm nay',
                    thu: Math.max(4, Math.round(totalThu / 1_000_000)),
                    chi: Math.max(2, Math.round(totalChi / 1_000_000)),
                  },
                ];
                const maxBar = Math.max(35, ...chartDays.map((d) => Math.max(d.thu, d.chi)));

                return (
                  <>
                    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                      <div className="p-4 rounded-2xl bg-gradient-to-br from-emerald-950/80 to-slate-950 border border-emerald-500/40">
                        <div className="text-[11px] text-emerald-300 font-semibold">Tổng Doanh Thu (Thu)</div>
                        <div className="text-xl font-black text-emerald-400 mt-1">{fmtVND(totalThu)}</div>
                        <div className="text-[10px] text-slate-400 mt-1">Đạt {revenuePct}% chỉ tiêu</div>
                      </div>
                      <div className="p-4 rounded-2xl bg-gradient-to-br from-rose-950/80 to-slate-950 border border-rose-500/40">
                        <div className="text-[11px] text-rose-300 font-semibold">Tổng Chi Phí (Lương/Ads/Kho)</div>
                        <div className="text-xl font-black text-rose-400 mt-1">{fmtVND(totalChi)}</div>
                        <div className="text-[10px] text-slate-400 mt-1">Tồn quỹ: {fmtVND(closingCash)}</div>
                      </div>
                      <div className="p-4 rounded-2xl bg-gradient-to-br from-pink-950/80 to-slate-950 border border-pink-500/40">
                        <div className="text-[11px] text-pink-300 font-semibold">Lợi Nhuận Ròng (Lãi/Lỗ)</div>
                        <div
                          className={`text-xl font-black mt-1 ${
                            netProfit >= 0 ? 'text-cyan-400' : 'text-red-400'
                          }`}
                        >
                          {netProfit >= 0 ? '+' : ''}
                          {fmtVND(netProfit)}
                        </div>
                        <div className="text-[10px] text-slate-400 mt-1">Giá trị kho: {fmtVND(totalStockValue)}</div>
                      </div>
                      <div className="p-4 rounded-2xl bg-gradient-to-br from-amber-950/80 to-slate-950 border border-amber-500/40">
                        <div className="text-[11px] text-amber-300 font-semibold">Tổng Công Nợ Phải Thu</div>
                        <div className="text-xl font-black text-amber-400 mt-1">{fmtVND(totalDebt)}</div>
                        <div className="text-[10px] text-slate-400 mt-1">
                          {customers.filter((c) => c.debt > 0).length} khách hàng đang nợ
                        </div>
                      </div>
                    </div>

                    {/* Customer Debt Collection Table */}
                    <div className="bg-slate-950/75 border border-amber-500/40 rounded-2xl p-4 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <h3 className="text-sm font-extrabold text-amber-400 flex items-center gap-1.5">
                            <Zap className="w-4 h-4" /> Bảng Công Nợ Khách Hàng & Tự Động Đi Thu Nợ
                          </h3>
                          <p className="text-[11px] text-slate-400">
                            Bấm “Cử @CFO Đi Thu Nợ” để @CFO phối hợp @Sales ra gọi nhắc thanh toán trong 3D và tự cộng Sổ Quỹ
                          </p>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            onClick={openDailyReport}
                            className="px-3 py-2 rounded-xl bg-gradient-to-r from-emerald-400 to-cyan-400 hover:brightness-110 text-slate-950 text-xs font-extrabold shadow-lg transition flex items-center gap-1.5"
                          >
                            📊 Xuất Excel Tổng Hợp Ngày
                          </button>
                          <button
                            onClick={() => {
                              exportCashbookCSV(cashbook, companyProfile.openingCash);
                              addNotification('success', '📥 Đã xuất file Sổ Quỹ (.CSV chuẩn UTF-8 cho Excel)!');
                            }}
                            className="px-3 py-2 rounded-xl bg-emerald-500/20 hover:bg-emerald-500 text-emerald-300 hover:text-slate-950 border border-emerald-500/40 text-xs font-extrabold transition flex items-center gap-1.5"
                          >
                            <Download className="w-3.5 h-3.5" /> Xuất Sổ Quỹ (.CSV)
                          </button>
                          <button
                            onClick={() =>
                              printFinancialReportPDF(companyProfile, cashbook, customers, totalStockValue)
                            }
                            className="px-3 py-2 rounded-xl bg-cyan-500/20 hover:bg-cyan-500 text-cyan-300 hover:text-slate-950 border border-cyan-500/40 text-xs font-extrabold transition flex items-center gap-1.5"
                          >
                            <Printer className="w-3.5 h-3.5" /> Xuất Báo Cáo Tài Chính (PDF)
                          </button>
                          <button
                            onClick={() => {
                              const paidTotal = payMonthlyPayroll();
                              addNotification('info', `💸 @CFO đã chốt & chi trả lương tháng: -${fmtVND(paidTotal)}`);
                              sendCommand(`@CFO đã hoàn tất chốt & chuyển khoản lương tháng (${fmtVND(paidTotal)}) cho toàn công ty!`);
                            }}
                            className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-pink-500 to-rose-500 hover:brightness-110 text-white text-xs font-extrabold shadow-lg transition"
                          >
                            💸 Chốt & Trả Lương Tháng ({fmtVND(totalPayroll)})
                          </button>
                        </div>
                      </div>

                      <div className="overflow-x-auto">
                        <table className="w-full text-xs text-left">
                          <thead className="text-[11px] text-slate-400 border-b border-slate-800">
                            <tr>
                              <th className="py-2">Khách hàng / Công ty</th>
                              <th>Số tiền nợ</th>
                              <th>Hạn thanh toán</th>
                              <th>Trạng thái</th>
                              <th className="text-right">Hành động</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-800/70">
                            {customers.map((c) => {
                              const status = c.debt <= 0 ? 'Đã thu' : c.debtStatus || 'Quá hạn';
                              return (
                                <tr key={c.id} className="text-slate-200">
                                  <td className="py-2.5">
                                    <div className="font-bold text-white">{c.name}</div>
                                    <div className="text-[10px] text-slate-400">
                                      {c.company} · {c.phone}
                                    </div>
                                  </td>
                                  <td className="font-mono font-bold text-amber-300">{fmtVND(c.debt)}</td>
                                  <td className="text-slate-300">{c.dueDate || '-'}</td>
                                  <td>
                                    <span
                                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                        status === 'Quá hạn'
                                          ? 'bg-red-500/20 text-red-400 border border-red-500/40'
                                          : status === 'Sắp đến hạn'
                                          ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                                          : 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/40'
                                      }`}
                                    >
                                      {status}
                                    </span>
                                  </td>
                                  <td className="text-right">
                                    {c.debt > 0 ? (
                                      <div className="flex items-center justify-end gap-1.5">
                                        <button
                                          onClick={() => {
                                            autonomousEngine.dispatchDebtCollection(c.id);
                                          }}
                                          className="px-2.5 py-1 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-[11px] transition"
                                        >
                                          ⚡ Cử @CFO Đi Thu Nợ
                                        </button>
                                        <button
                                          onClick={() => handleCollectDebt(c)}
                                          className="px-2 py-1 rounded-lg bg-emerald-500/20 text-emerald-300 hover:bg-emerald-500 hover:text-slate-950 font-bold text-[11px]"
                                        >
                                          Thu ngay
                                        </button>
                                      </div>
                                    ) : (
                                      <span className="text-[11px] text-emerald-400 font-semibold">✓ Đã hoàn tất</span>
                                    )}
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    </div>

                    {/* Cashbook + Cashflow Chart */}
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                      <div className="lg:col-span-7 bg-slate-950/60 border border-pink-500/30 rounded-2xl p-4 space-y-3">
                        <div className="flex items-center justify-between flex-wrap gap-2">
                          <h3 className="text-sm font-bold text-pink-400">Sổ Quỹ & Phiếu Thu / Chi</h3>
                          <div className="flex gap-1">
                            {(['ALL', 'THU', 'CHI'] as const).map((f) => (
                              <button
                                key={f}
                                onClick={() => setCashFilter(f)}
                                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold ${
                                  cashFilter === f ? 'bg-pink-500 text-white' : 'bg-slate-800 text-slate-300'
                                }`}
                              >
                                {f === 'ALL' ? 'Tất cả' : f === 'THU' ? 'Phiếu Thu' : 'Phiếu Chi'}
                              </button>
                            ))}
                          </div>
                        </div>

                        <div className="flex gap-2 flex-wrap sm:flex-nowrap">
                          <select
                            value={cashType}
                            onChange={(e) => setCashType(e.target.value as 'THU' | 'CHI')}
                            className="bg-slate-900 border border-slate-700 rounded-xl px-2.5 py-1.5 text-xs text-white"
                          >
                            <option value="THU">+ PHIẾU THU</option>
                            <option value="CHI">- PHIẾU CHI</option>
                          </select>
                          <input
                            type="number"
                            value={cashAmt}
                            onChange={(e) => setCashAmt(e.target.value)}
                            placeholder="Số tiền..."
                            className="w-32 bg-slate-900 border border-slate-700 rounded-xl px-3 py-1.5 text-xs text-white"
                          />
                          <input
                            value={cashNote}
                            onChange={(e) => setCashNote(e.target.value)}
                            placeholder="Nội dung thu/chi..."
                            className="flex-1 bg-slate-900 border border-slate-700 rounded-xl px-3 py-1.5 text-xs text-white"
                          />
                          <button
                            onClick={() => {
                              const amt = Number(cashAmt);
                              if (!amt) return;
                              addCashEntry({
                                type: cashType,
                                amount: amt,
                                category: 'Quỹ doanh nghiệp',
                                note: cashNote || 'Phiếu thu/chi thủ công',
                              });
                              setCashAmt('');
                              setCashNote('');
                            }}
                            className="px-3.5 py-1.5 rounded-xl bg-pink-500 hover:bg-pink-400 text-white text-xs font-bold"
                          >
                            + Ghi sổ
                          </button>
                        </div>

                        <div className="max-h-56 overflow-y-auto space-y-1.5">
                          {filteredCash.map((c) => (
                            <div
                              key={c.id}
                              className="flex items-center justify-between p-2.5 rounded-xl bg-slate-900 border border-slate-800 text-xs"
                            >
                              <div>
                                <span
                                  className={`font-bold mr-2 ${c.type === 'THU' ? 'text-emerald-400' : 'text-rose-400'}`}
                                >
                                  [{c.type}]
                                </span>
                                <span className="text-white">{c.note}</span>
                                <div className="text-[10px] text-slate-400">
                                  {c.category} · {c.date}
                                </div>
                              </div>
                              <span
                                className={`font-bold shrink-0 ${
                                  c.type === 'THU' ? 'text-emerald-400' : 'text-rose-400'
                                }`}
                              >
                                {c.type === 'THU' ? '+' : '-'}
                                {fmtVND(c.amount)}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>

                      {/* Cashflow Bar Chart (Thu vs Chi) */}
                      <div className="lg:col-span-5 bg-slate-950/60 border border-pink-500/30 rounded-2xl p-4 flex flex-col justify-between gap-4">
                        <div>
                          <h3 className="text-sm font-bold text-pink-400">Biểu Đồ Dòng Tiền Thu vs Chi (Triệu VNĐ)</h3>
                          <div className="flex items-center gap-4 text-[11px] mt-1">
                            <span className="flex items-center gap-1 text-emerald-400">
                              <span className="w-2.5 h-2.5 rounded bg-emerald-500" /> Thu
                            </span>
                            <span className="flex items-center gap-1 text-rose-400">
                              <span className="w-2.5 h-2.5 rounded bg-rose-500" /> Chi
                            </span>
                          </div>
                        </div>

                        <div className="h-44 flex items-end justify-between gap-2 px-2 pt-4 border-b border-slate-800">
                          {chartDays.map((d) => (
                            <div key={d.day} className="flex-1 flex flex-col items-center gap-1 h-full justify-end">
                              <div className="w-full flex items-end justify-center gap-1 h-32">
                                <div
                                  className="w-3.5 bg-emerald-500 rounded-t-md transition-all"
                                  style={{ height: `${Math.min(100, (d.thu / maxBar) * 100)}%` }}
                                  title={`Thu: ${d.thu}tr`}
                                />
                                <div
                                  className="w-3.5 bg-rose-500 rounded-t-md transition-all"
                                  style={{ height: `${Math.min(100, (d.chi / maxBar) * 100)}%` }}
                                  title={`Chi: ${d.chi}tr`}
                                />
                              </div>
                              <span className="text-[10px] text-slate-400 font-semibold">{d.day}</span>
                            </div>
                          ))}
                        </div>

                        <div className="space-y-1.5">
                          <div className="flex justify-between text-xs">
                            <span className="text-slate-300">Tiến độ mục tiêu tuần</span>
                            <span className="text-emerald-400 font-bold">{revenuePct}%</span>
                          </div>
                          <div className="h-2.5 rounded-full bg-slate-800 overflow-hidden">
                            <div
                              className="h-full bg-gradient-to-r from-emerald-500 to-cyan-400 rounded-full"
                              style={{ width: `${revenuePct}%` }}
                            />
                          </div>
                        </div>
                      </div>
                    </div>
                  </>
                );
              })()}
            </div>
          )}

          {/* 5. NHÂN SỰ & VIỆC — HỒ SƠ 60 AI AGENTS, NĂNG LƯỢNG, BẢNG LƯƠNG & MỞ RỘNG 4 TẦNG */}
          {activeModule === 'HR' && <HRCommandTab botReport={botReport} onBotSummary={handleBotSummary} />}

          {/* 6. KĨ THUẬT — TECH COMMAND CENTER */}
          {activeModule === 'TECH' && <TechCommandCenter />}
          {activeModule === 'KNOWLEDGE' && <KnowledgeWorkflowTab />}
        </div>
      </div>
    </div>
  );
};
