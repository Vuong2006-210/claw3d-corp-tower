import React, { useState } from 'react';
import { AlertTriangle, Check, Edit3, PackagePlus, X } from 'lucide-react';
import { ProductItem, useBusinessStore } from '../store/businessStore';
import { useOfficeStore } from '../store/officeStore';
import { syncBusinessWithCloud } from '../services/cloudSync';

const fmtVND = (n: number) => `${Math.round(n).toLocaleString('vi-VN')} đ`;

export const LowStockQuickBar: React.FC = () => {
  const products = useBusinessStore((s) => s.products);
  const restockProduct = useBusinessStore((s) => s.restockProduct);
  const bulkRestockLowStock = useBusinessStore((s) => s.bulkRestockLowStock);
  const updateProduct = useBusinessStore((s) => s.updateProduct);
  const addNotification = useOfficeStore((s) => s.addNotification);

  const [editing, setEditing] = useState<ProductItem | null>(null);
  const [editName, setEditName] = useState('');
  const [editPrice, setEditPrice] = useState('');
  const [editStock, setEditStock] = useState('');

  const lowItems = products.filter((p) => p.stock <= 5);

  const openEdit = (p: ProductItem) => {
    setEditing(p);
    setEditName(p.name);
    setEditPrice(String(p.price));
    setEditStock(String(p.stock));
  };

  const saveEdit = () => {
    if (!editing) return;
    const nextPrice = Math.max(0, Number(editPrice) || editing.price);
    const nextStock = Math.max(0, Math.round(Number(editStock) || 0));
    updateProduct(editing.id, {
      name: editName.trim() || editing.name,
      price: nextPrice,
      stock: nextStock,
    });
    addNotification('success', `✅ Đã cập nhật "${editName.trim() || editing.name}" (${fmtVND(nextPrice)}) — đồng bộ thẳng ra /shop!`);
    void syncBusinessWithCloud(true);
    setEditing(null);
  };

  return (
    <div className="space-y-2">
      {lowItems.length > 0 && (
        <div className="p-3 rounded-2xl bg-rose-950/55 border border-rose-500/45 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-extrabold text-rose-300">
              <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
              <span>Cảnh báo Tồn Kho Thấp ({lowItems.length} mã ≤ 5 SP) — Đồng bộ Kệ 3D &amp; /shop</span>
            </div>
            <button
              type="button"
              onClick={() => {
                const res = bulkRestockLowStock();
                addNotification('success', `📦 Đã nhập nhanh toàn bộ ${res.count} mã sắp hết hàng!`);
                void syncBusinessWithCloud(true);
              }}
              className="px-3 py-1 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-[11px] font-black flex items-center gap-1 transition"
            >
              <PackagePlus className="w-3.5 h-3.5" />
              +10 Nhập toàn bộ ({lowItems.length})
            </button>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {lowItems.slice(0, 8).map((p) => (
              <div
                key={p.id}
                className="flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-slate-950/85 border border-rose-400/30 text-[11px]"
              >
                <span className="font-mono font-bold text-rose-300">{p.sku}</span>
                <span className="text-slate-200 max-w-[140px] truncate">{p.name}</span>
                <span className="px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-300 font-mono font-bold text-[10px]">
                  Còn {p.stock}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    restockProduct(p.id, 10, true);
                    addNotification('success', `📦 +10 ${p.name} — Kệ kho 3D đã cập nhật!`);
                    void syncBusinessWithCloud(true);
                  }}
                  className="px-1.5 py-0.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500 text-emerald-300 hover:text-slate-950 font-extrabold text-[10px] transition"
                >
                  +10
                </button>
                <button
                  type="button"
                  onClick={() => openEdit(p)}
                  className="p-0.5 text-slate-400 hover:text-cyan-300 transition"
                  title="Sửa nhanh tên / giá sản phẩm"
                >
                  <Edit3 className="w-3 h-3" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Quick Inline Product Price/Name Editor Strip */}
      <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
        <span className="text-slate-400 font-semibold">✏️ Sửa nhanh SP đồng bộ /shop:</span>
        {products.slice(0, 6).map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={() => openEdit(p)}
            className="px-2 py-0.5 rounded-lg bg-white/[0.05] hover:bg-cyan-500/20 border border-white/10 hover:border-cyan-400/40 text-slate-300 hover:text-cyan-200 transition"
          >
            {p.sku} · {fmtVND(p.price)}
          </button>
        ))}
      </div>

      {editing && (
        <div className="p-3 rounded-2xl bg-slate-900 border border-cyan-400/45 flex flex-wrap items-center gap-2 text-xs">
          <span className="font-mono font-bold text-cyan-300">{editing.sku}</span>
          <input
            value={editName}
            onChange={(e) => setEditName(e.target.value)}
            placeholder="Tên sản phẩm..."
            className="flex-1 min-w-[180px] bg-slate-950 border border-slate-700 rounded-xl px-2.5 py-1.5 text-white text-xs"
          />
          <input
            type="number"
            value={editPrice}
            onChange={(e) => setEditPrice(e.target.value)}
            placeholder="Giá bán (VNĐ)"
            className="w-32 bg-slate-950 border border-slate-700 rounded-xl px-2.5 py-1.5 text-emerald-300 font-mono text-xs"
          />
          <input
            type="number"
            value={editStock}
            onChange={(e) => setEditStock(e.target.value)}
            placeholder="Tồn kho"
            className="w-20 bg-slate-950 border border-slate-700 rounded-xl px-2.5 py-1.5 text-amber-300 font-mono text-xs"
          />
          <button
            type="button"
            onClick={saveEdit}
            className="px-3 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold flex items-center gap-1"
          >
            <Check className="w-3.5 h-3.5" />
            Lưu
          </button>
          <button
            type="button"
            onClick={() => setEditing(null)}
            className="p-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
};
