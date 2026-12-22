import React, { useState } from 'react';
import { Building2, CheckCircle2, Rocket, Sparkles, X } from 'lucide-react';
import { useBusinessStore, ProductItem } from '../store/businessStore';
import { useOfficeStore } from '../store/officeStore';
import { BACKEND_ORIGIN } from '../config/api';
import { syncBusinessWithCloud } from '../services/cloudSync';
import { syncDailyReportToZaloBot } from '../services/zaloReportSync';
import { generateProductArtworkUrl } from '../utils/productArtwork';
import { useMultiplayerStore } from '../store/multiplayerStore';

interface IndustryPreset {
  id: string;
  label: string;
  industry: string;
  sprintGoal: string;
  revenueTarget: number;
  products: Omit<ProductItem, 'imageUrl'>[];
}

const INDUSTRY_PRESETS: IndustryPreset[] = [
  {
    id: 'ai_saas',
    label: '🤖 Công nghệ AI & SaaS',
    industry: 'Công nghệ AI & Giải pháp Doanh nghiệp',
    sprintGoal: 'Tự động hóa vận hành 24/7 & Mở rộng 50 khách hàng Enterprise',
    revenueTarget: 15_000_000_000,
    products: [
      { id: 'P1', sku: 'CLAW-ENT', name: 'Gói CLAW3D Enterprise HQ (Năm)', price: 15000000, cost: 4000000, stock: 20, category: 'Phần mềm & AI' },
      { id: 'P2', sku: 'AI-AGENT-5', name: 'Gói Mở rộng 5 AI Agents', price: 4500000, cost: 1200000, stock: 12, category: 'Phần mềm & AI' },
      { id: 'P3', sku: 'POS-TERM', name: 'Thiết bị POS Cảm Ứng 3D', price: 6800000, cost: 4200000, stock: 8, category: 'Phần cứng & Thiết bị' },
    ],
  },
  {
    id: 'ecommerce',
    label: '🛍️ Bán lẻ & Thương mại điện tử',
    industry: 'Bán lẻ Đa kênh & E-Commerce',
    sprintGoal: 'Đẩy 500 đơn/tuần trên /shop & TikTok @nocvuong06',
    revenueTarget: 3_000_000_000,
    products: [
      { id: 'EC-1', sku: 'COMBO-VIP', name: 'Combo Best-Seller Cao Cấp', price: 1490000, cost: 650000, stock: 45, category: 'Phụ kiện & Mở rộng' },
      { id: 'EC-2', sku: 'SMART-KIT', name: 'Bộ Thiết Bị Thông Minh Pro', price: 2950000, cost: 1500000, stock: 28, category: 'Phần cứng & Thiết bị' },
      { id: 'EC-3', sku: 'GIFT-BOX', name: 'Hộp Quà Doanh Nghiệp Limited', price: 890000, cost: 380000, stock: 60, category: 'Phụ kiện & Mở rộng' },
    ],
  },
  {
    id: 'fnb',
    label: '☕ F&B & Chuỗi Café / Nhà hàng',
    industry: 'F&B & Chuỗi Cửa Hàng Hiện Đại',
    sprintGoal: 'Tối ưu doanh số chi nhánh & Giao hàng nhanh 24/7',
    revenueTarget: 2_500_000_000,
    products: [
      { id: 'FB-1', sku: 'CAFE-SIG', name: 'Set Cà Phê Đặc Sản Rang Xay (1kg)', price: 420000, cost: 180000, stock: 80, category: 'Phụ kiện & Mở rộng' },
      { id: 'FB-2', sku: 'MEMBER-GOLD', name: 'Thẻ Thành Viên VIP Năm (Ưu đãi 20%)', price: 1990000, cost: 200000, stock: 50, category: 'Dịch vụ Triển khai' },
      { id: 'FB-3', sku: 'CATER-PRO', name: 'Gói Tiệc Văn Phòng 30 Người', price: 5500000, cost: 2400000, stock: 15, category: 'Dịch vụ Triển khai' },
    ],
  },
  {
    id: 'agency',
    label: '🎬 Agency Marketing & Media',
    industry: 'Truyền thông, Video AI & Performance Ads',
    sprintGoal: 'Sản xuất 30 Video Viral/tháng & Tối ưu ROAS > 4.0',
    revenueTarget: 5_000_000_000,
    products: [
      { id: 'AG-1', sku: 'TIKTOK-30', name: 'Gói Xây Kênh TikTok 30 Video AI/Tháng', price: 12000000, cost: 3500000, stock: 15, category: 'Dịch vụ Triển khai' },
      { id: 'AG-2', sku: 'BRAND-360', name: 'Bộ Nhận Diện Thương Hiệu 360°', price: 18500000, cost: 6000000, stock: 10, category: 'Dịch vụ Triển khai' },
      { id: 'AG-3', sku: 'ADS-GROWTH', name: 'Gói Chạy Quảng Cáo Đa Kênh', price: 9500000, cost: 2500000, stock: 20, category: 'Phần mềm & AI' },
    ],
  },
  {
    id: 'realestate',
    label: '🏙️ Bất động sản & Nội thất',
    industry: 'Môi giới BĐS Cao Cấp & Thiết kế 3D',
    sprintGoal: 'Chốt 10 giao dịch VIP & Chăm sóc khách hàng tự động',
    revenueTarget: 25_000_000_000,
    products: [
      { id: 'RE-1', sku: 'TOUR-3D', name: 'Gói Dựng Sa Bàn & Tham Quan 3D VR', price: 28000000, cost: 9000000, stock: 10, category: 'Dịch vụ Triển khai' },
      { id: 'RE-2', sku: 'DESIGN-VIP', name: 'Thiết Kế Nội Thất Căn Hộ Cao Cấp', price: 35000000, cost: 12000000, stock: 8, category: 'Dịch vụ Triển khai' },
      { id: 'RE-3', sku: 'CRM-BDS', name: 'Hệ Thống CRM Chăm Sóc Khách VIP', price: 14000000, cost: 4000000, stock: 16, category: 'Phần mềm & AI' },
    ],
  },
];

export const OnboardingWizardModal: React.FC = () => {
  const showOnboarding = useMultiplayerStore((s) => s.showOnboarding);
  const setShowOnboarding = useMultiplayerStore((s) => s.setShowOnboarding);
  const companyProfile = useBusinessStore((s) => s.companyProfile);
  const updateCompanyProfile = useBusinessStore((s) => s.updateCompanyProfile);
  const addNotification = useOfficeStore((s) => s.addNotification);

  const [presetId, setPresetId] = useState('ai_saas');
  const [companyName, setCompanyName] = useState(companyProfile.name || 'CLAW3D CORP TOWER');
  const [bankId, setBankId] = useState('MB');
  const [accountNo, setAccountNo] = useState('0798431026');
  const [replaceCatalog, setReplaceCatalog] = useState(false);
  const [applying, setApplying] = useState(false);
  const [done, setDone] = useState(false);

  if (!showOnboarding) return null;

  const selected = INDUSTRY_PRESETS.find((p) => p.id === presetId) || INDUSTRY_PRESETS[0];

  const handleApply = async () => {
    setApplying(true);
    updateCompanyProfile({
      name: companyName.trim() || selected.label,
      industry: selected.industry,
      sprintGoal: selected.sprintGoal,
      revenueTarget: selected.revenueTarget,
    });

    if (replaceCatalog) {
      const seeded: ProductItem[] = selected.products.map((p) => ({
        ...p,
        imageUrl: generateProductArtworkUrl(p.sku, p.name, p.category),
      }));
      useBusinessStore.setState({ products: seeded });
    }

    try {
      await fetch(`${BACKEND_ORIGIN}/api/payments/config`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          bankId: bankId.trim().toUpperCase(),
          accountNo: accountNo.trim(),
          accountName: (companyName.trim() || 'CLAW3D CORP').toUpperCase(),
        }),
      });
    } catch {
      // ignore offline
    }

    await syncBusinessWithCloud(true);
    await syncDailyReportToZaloBot();
    addNotification('success', `✨ Đã thiết lập thương hiệu "${companyName}" (${selected.industry}) toàn hệ thống!`);
    setApplying(false);
    setDone(true);
    window.setTimeout(() => {
      setDone(false);
      setShowOnboarding(false);
    }, 1100);
  };

  return (
    <div className="fixed inset-0 z-[90] bg-black/75 backdrop-blur-xl flex items-center justify-center p-4">
      <div className="max-w-xl w-full rounded-3xl bg-slate-950/95 border border-cyan-400/40 p-6 space-y-5 shadow-2xl">
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-amber-400 to-cyan-400 flex items-center justify-center text-slate-950">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-black text-white">Onboarding 60 Giây — White-Label Công Ty 3D</h2>
              <p className="text-xs text-slate-400">
                Chọn ngành nghề & tên thương hiệu → tự đổi biển hiệu tòa nhà, kho /shop & báo cáo Zalo
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setShowOnboarding(false)}
            className="p-1.5 rounded-xl text-slate-400 hover:text-white hover:bg-white/10"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Step 1: Industry Template */}
        <div className="space-y-2">
          <div className="text-xs font-extrabold text-cyan-300">1. Chọn mẫu ngành nghề kinh doanh:</div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {INDUSTRY_PRESETS.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setPresetId(p.id)}
                className={`p-2.5 rounded-xl border text-left text-xs font-bold transition ${
                  presetId === p.id
                    ? 'bg-cyan-500/20 border-cyan-400 text-white shadow'
                    : 'bg-slate-900 border-white/10 text-slate-300 hover:border-white/25'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        {/* Step 2: Brand Name & VietQR */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <label className="space-y-1">
            <span className="text-slate-300 font-bold flex items-center gap-1">
              <Building2 className="w-3.5 h-3.5 text-amber-400" />
              Tên công ty (biển nóc 3D & /shop)
            </span>
            <input
              value={companyName}
              onChange={(e) => setCompanyName(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-white/15 text-white font-bold"
            />
          </label>
          <div className="grid grid-cols-3 gap-1.5 items-end">
            <label className="space-y-1">
              <span className="text-slate-300 font-bold">Ngân hàng</span>
              <input
                value={bankId}
                onChange={(e) => setBankId(e.target.value)}
                className="w-full px-2 py-2 rounded-xl bg-slate-900 border border-white/15 text-white font-mono uppercase"
              />
            </label>
            <label className="col-span-2 space-y-1">
              <span className="text-slate-300 font-bold">Số tài khoản VietQR</span>
              <input
                value={accountNo}
                onChange={(e) => setAccountNo(e.target.value)}
                className="w-full px-2.5 py-2 rounded-xl bg-slate-900 border border-white/15 text-white font-mono"
              />
            </label>
          </div>
        </div>

        <label className="flex items-center gap-2 text-xs text-slate-300 bg-slate-900/80 border border-white/10 rounded-xl px-3 py-2 cursor-pointer">
          <input
            type="checkbox"
            checked={replaceCatalog}
            onChange={(e) => setReplaceCatalog(e.target.checked)}
            className="accent-cyan-400"
          />
          Nạp luôn bộ sản phẩm mẫu của ngành <b className="text-cyan-300">{selected.label}</b> vào Kho & /shop
        </label>

        {done ? (
          <div className="py-3 rounded-2xl bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 text-sm font-black flex items-center justify-center gap-2">
            <CheckCircle2 className="w-5 h-5" />
            Đã áp dụng thương hiệu mới toàn hệ thống!
          </div>
        ) : (
          <button
            type="button"
            disabled={applying}
            onClick={handleApply}
            className="w-full py-3 rounded-2xl bg-gradient-to-r from-cyan-400 to-blue-500 hover:brightness-110 text-slate-950 text-sm font-black shadow-lg flex items-center justify-center gap-2 transition disabled:opacity-50"
          >
            <Rocket className="w-4 h-4" />
            {applying ? 'Đang đồng bộ 3D, /shop & Bot Zalo...' : '🚀 Kích hoạt Thương Hiệu & Đồng Bộ Ngay'}
          </button>
        )}
      </div>
    </div>
  );
};
