import React, { useCallback, useEffect, useState } from 'react';
import { Bot, MessageSquare, RefreshCw, Send, ShoppingBag } from 'lucide-react';
import { BACKEND_ORIGIN } from '../config/api';
import { syncBusinessWithCloud } from '../services/cloudSync';

interface OmniMessage {
  sender: 'customer' | 'ai';
  text: string;
  time: string;
}

interface OmniThread {
  id: string;
  channel: string;
  customerName: string;
  customerPhone?: string;
  status?: string;
  orderId?: string | null;
  updatedAt?: string;
  messages: OmniMessage[];
}

export const OmnichannelInboxCard: React.FC = () => {
  const [threads, setThreads] = useState<OmniThread[]>([]);
  const [loading, setLoading] = useState(false);
  const [simChannel, setSimChannel] = useState<'facebook' | 'zalo_oa' | 'tiktok'>('facebook');
  const [simName, setSimName] = useState('Chị Thảo (Khách FB)');
  const [simText, setSimText] = useState('Shop báo giá gói CLAW-ENT và chốt đơn giúp mình nhé!');
  const [simBusy, setSimBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const loadThreads = useCallback(async () => {
    setLoading(true);
    try {
      const r = await fetch(`${BACKEND_ORIGIN}/api/omnichannel/threads`);
      const data = await r.json();
      if (data?.ok && Array.isArray(data.threads)) {
        setThreads(data.threads);
      }
    } catch {
      // backend offline
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadThreads();
  }, [loadThreads]);

  const handleSimulate = async () => {
    if (!simText.trim()) return;
    setSimBusy(true);
    setNotice(null);
    try {
      const r = await fetch(`${BACKEND_ORIGIN}/api/omnichannel/simulate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          channel: simChannel,
          customerName: simName.trim() || 'Khách hàng mới',
          customerPhone: '0988776655',
          text: simText.trim(),
        }),
      });
      const data = await r.json();
      if (data?.ok) {
        setNotice(
          data.order
            ? `✅ @CS AI đã tự chốt đơn ${data.order.id} & gửi VietQR tự động!`
            : '🤖 @CS AI đã tự động trả lời tư vấn sản phẩm từ kho thật!'
        );
        await loadThreads();
        if (data.order) {
          void syncBusinessWithCloud(false);
        }
      }
    } catch {
      setNotice('Không kết nối được Backend Omnichannel.');
    } finally {
      setSimBusy(false);
    }
  };

  return (
    <div className="bg-slate-950/75 border border-pink-500/30 rounded-2xl p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Bot className="w-4 h-4 text-pink-400" />
          <h4 className="text-xs font-extrabold text-pink-300">
            🤖 Hộp Thư Omnichannel AI Thật (Facebook · Zalo OA · TikTok Shop)
          </h4>
          <span className="px-2 py-0.5 rounded-full bg-pink-500/15 border border-pink-400/30 text-[10px] font-bold text-pink-200">
            {threads.length} hội thoại
          </span>
        </div>
        <button
          type="button"
          onClick={() => void loadThreads()}
          disabled={loading}
          className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-slate-200 text-[10.5px] font-bold flex items-center gap-1 transition"
        >
          <RefreshCw className={`w-3 h-3 ${loading ? 'animate-spin' : ''}`} />
          Làm mới
        </button>
      </div>

      {/* Quick Test Customer Message */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-2">
        <select
          value={simChannel}
          onChange={(e) => setSimChannel(e.target.value as 'facebook' | 'zalo_oa' | 'tiktok')}
          className="md:col-span-2 bg-slate-900 border border-slate-700 rounded-xl px-2 py-1.5 text-xs text-white"
        >
          <option value="facebook">Facebook</option>
          <option value="zalo_oa">Zalo OA</option>
          <option value="tiktok">TikTok</option>
        </select>
        <input
          value={simName}
          onChange={(e) => setSimName(e.target.value)}
          placeholder="Tên khách..."
          className="md:col-span-3 bg-slate-900 border border-slate-700 rounded-xl px-2.5 py-1.5 text-xs text-white"
        />
        <input
          value={simText}
          onChange={(e) => setSimText(e.target.value)}
          placeholder="Nhập tin nhắn khách hỏi / chốt đơn..."
          className="md:col-span-5 bg-slate-900 border border-slate-700 rounded-xl px-2.5 py-1.5 text-xs text-white"
        />
        <button
          type="button"
          disabled={simBusy}
          onClick={() => void handleSimulate()}
          className="md:col-span-2 px-3 py-1.5 rounded-xl bg-gradient-to-r from-pink-500 to-violet-500 hover:brightness-110 text-white text-xs font-extrabold flex items-center justify-center gap-1 transition"
        >
          <Send className="w-3 h-3" />
          {simBusy ? 'Đang gửi...' : 'Test AI'}
        </button>
      </div>

      {notice && (
        <div className="px-3 py-1.5 rounded-lg bg-emerald-500/15 border border-emerald-400/35 text-emerald-300 text-[11px] font-semibold">
          {notice}
        </div>
      )}

      {/* Live Threads */}
      {threads.length === 0 ? (
        <div className="text-[11px] text-slate-400 text-center py-4 border border-dashed border-slate-800 rounded-xl">
          Chưa có tin nhắn đa kênh nào. Bấm <b>Test AI</b> ở trên hoặc kết nối Webhook Facebook / Zalo OA để AI tự động tư vấn &amp; chốt đơn VietQR!
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 max-h-[240px] overflow-y-auto pr-1">
          {threads.slice(0, 8).map((th) => {
            const lastCustomer = [...(th.messages || [])].reverse().find((m) => m.sender === 'customer');
            const lastAi = [...(th.messages || [])].reverse().find((m) => m.sender === 'ai');
            return (
              <div
                key={th.id}
                className="p-2.5 rounded-xl bg-slate-900/90 border border-slate-800 space-y-1.5 text-[11px]"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <MessageSquare className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                    <span className="font-bold text-white truncate">{th.customerName}</span>
                    <span className="px-1.5 py-0.5 rounded bg-slate-800 text-[9.5px] uppercase font-bold text-cyan-300">
                      {th.channel}
                    </span>
                  </div>
                  {th.orderId && (
                    <span className="px-1.5 py-0.5 rounded bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 text-[9.5px] font-mono font-bold flex items-center gap-1 shrink-0">
                      <ShoppingBag className="w-2.5 h-2.5" />
                      {th.orderId}
                    </span>
                  )}
                </div>
                {lastCustomer && (
                  <div className="text-slate-300 bg-slate-950/70 rounded-lg px-2 py-1 line-clamp-2">
                    <span className="text-slate-500 font-semibold">Khách: </span>
                    {lastCustomer.text}
                  </div>
                )}
                {lastAi && (
                  <div className="text-emerald-200/90 bg-emerald-950/35 border border-emerald-500/20 rounded-lg px-2 py-1 line-clamp-2">
                    <span className="text-emerald-400 font-semibold">@CS AI: </span>
                    {lastAi.text}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
