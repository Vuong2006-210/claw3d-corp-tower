import { AGENTS, AgentRole, ZONES } from '../shared/officeData';
import { useBusinessStore } from '../store/businessStore';
import { useOfficeStore } from '../store/officeStore';
import { BACKEND_ORIGIN } from '../config/api';
import { audioManager } from './AudioManager';
import { getCharacterIdentity } from './CharacterVoiceProfiles';

export type MeetingTopic = 'STANDUP' | 'SALES_MARKETING' | 'CRISIS_STOCK' | 'TECH_AI_4FLOORS';

export interface MeetingTurn {
  role: AgentRole;
  text: string;
  screen?: string;
}

const BOSS_ROLES = new Set<string>(['@CEO', '@COO', '@CTO', '@CFO', '@CMO', '@HR', '@Secretary']);

function formatRevenueNatural(vnd: number): string {
  if (vnd >= 1_000_000_000) {
    const ty = (vnd / 1_000_000_000).toFixed(2).replace(/\.?0+$/, '').replace('.', ' phẩy ');
    return `${ty} tỷ đồng`;
  }
  if (vnd >= 1_000_000) {
    return `${Math.round(vnd / 1_000_000)} triệu đồng`;
  }
  return `${Math.round(vnd).toLocaleString('vi-VN')} đồng`;
}

function buildMeetingTurns(topic: MeetingTopic): MeetingTurn[] {
  const biz = useBusinessStore.getState();
  const totalRev = biz.cashbook.filter((c) => c.type === 'THU').reduce((sum, c) => sum + c.amount, 0);
  const revPct = Math.min(999, Math.round((totalRev / Math.max(1, biz.companyProfile.revenueTarget)) * 100));
  const lowItems = biz.products.filter((p) => p.stock <= 5);
  const topLow = lowItems[0];
  const totalDebt = biz.customers.reduce((sum, c) => sum + Math.max(0, c.debt), 0);
  const openTickets = biz.techTickets.filter((t) => t.status !== 'Hoàn thành').length;
  const orderCount = biz.orders.length;
  const videoCount = biz.marketingVideos.length;
  const company = biz.companyProfile.name || 'CLAW3D Corp';

  const salesName = getCharacterIdentity('@Sales').displayName;
  const cmoName = getCharacterIdentity('@CMO').displayName;
  const ctoName = getCharacterIdentity('@CTO').displayName;
  const cfoName = getCharacterIdentity('@CFO').displayName;
  const aiLeadName = getCharacterIdentity('@AI_Lead').displayName;

  if (topic === 'TECH_AI_4FLOORS') {
    return [
      {
        role: '@CEO',
        text: `Chào lãnh đạo cả 4 tầng ${company}. Hôm nay chúng ta họp rà soát công nghệ AI, phòng thu Tầng 3 và hạ tầng vận hành 24 trên 7. Mời ${aiLeadName} Tầng 2 báo cáo trước nhé.`,
        screen: '🤖 HỌP AI & 4 TẦNG',
      },
      {
        role: '@AI_Lead',
        text: `Dạ báo cáo sếp, phòng R và D Tầng 2 đã tối ưu xong bộ não tự chủ cho toàn bộ 60 trợ lý AI, phản hồi tư vấn khách hàng nhanh hơn và chính xác hơn rất nhiều ạ.`,
        screen: '🧠 TẦNG 2 · AI LAB',
      },
      {
        role: '@CloudArch',
        text: `Phòng Cloud NOC Tầng 3 báo cáo: hệ thống chạy ổn định 24 trên 7 với ổ đĩa lưu trữ bền vững, Bot Zalo tự động đồng bộ báo cáo và cảnh báo P0 ngay lập tức ạ.`,
        screen: '☁️ TẦNG 3 · CLOUD NOC',
      },
      {
        role: '@Livestreamer',
        text: `Khu Studio Media Tầng 3 đã sẵn sàng kịch bản livestream chốt đơn cùng ${Math.max(1, videoCount)} video AI chuẩn TikTok để đẩy mạnh lượt truy cập trang shop ạ!`,
        screen: '🎥 TẦNG 3 · MEDIA HUB',
      },
      {
        role: '@BoardSec',
        text: `Thư ký Hội đồng Tầng 4 đã ghi nhận đầy đủ biên bản cuộc họp và chuẩn bị sẵn báo cáo điều hành gửi Chủ tịch ngay sau phiên họp ạ.`,
        screen: '📑 TẦNG 4 · THƯ KÝ HĐQT',
      },
      {
        role: '@CEO',
        text: `Tuyệt vời! Cả 4 tầng phối hợp rất nhịp nhàng. Mọi người quay về vị trí triển khai đúng kế hoạch và báo cáo lại lúc cuối ngày nhé!`,
        screen: '✅ CHỐT KẾ HOẠCH 4 TẦNG',
      },
    ];
  }

  if (topic === 'SALES_MARKETING') {
    return [
      {
        role: '@CEO',
        text: `Chào cả đội kinh doanh và marketing ${company}. Hôm nay chúng ta họp nhanh để đẩy doanh thu vượt mốc ${revPct} phần trăm mục tiêu. ${cmoName} cập nhật tiến độ chiến dịch giúp anh nhé.`,
        screen: '📊 HỌP ĐẨY DOANH SỐ',
      },
      {
        role: '@CMO',
        text: `Dạ báo cáo sếp, phòng Marketing đã sản xuất ${Math.max(1, videoCount)} video AI đăng kênh TikTok và chạy chiến dịch kéo khách về trang shop tự động ạ.`,
        screen: '🎬 TIKTOK & VIDEO AI',
      },
      {
        role: '@Sales',
        text: `Bên Sales đã chốt ${orderCount} đơn hàng mới rồi sếp ơi! Các đơn chuyển khoản VietQR tự động xác nhận rất mượt. Em đề xuất đẩy thêm combo ưu đãi cho khách VIP.`,
        screen: `🛒 ${orderCount} ĐƠN HÀNG`,
      },
      {
        role: '@CS',
        text: `Đội chăm sóc khách hàng đang trả lời tự động trên Facebook và Zalo O A không sót tin nhắn nào, tỉ lệ khách hỏi chuyển sang đặt đơn tăng rõ rệt ạ.`,
        screen: '💬 CSKH ĐA KÊNH',
      },
      {
        role: '@CFO',
        text: `Về tài chính, dòng tiền thực thu hiện đạt ${formatRevenueNatural(totalRev)}. Bên kế toán sẽ theo sát công nợ ${formatRevenueNatural(totalDebt)} để thu hồi đúng hạn.`,
        screen: '💰 DÒNG TIỀN & CÔNG NỢ',
      },
      {
        role: '@CEO',
        text: `Rất tốt! ${cmoName} tiếp tục ra video mới, ${salesName} bám sát khách VIP và chốt thật mạnh hôm nay nhé. Cảm ơn mọi người, giải tán về vị trí làm việc!`,
        screen: '✅ CHỐT CHIẾN DỊCH',
      },
    ];
  }

  if (topic === 'CRISIS_STOCK') {
    return [
      {
        role: '@COO',
        text: `Cả đội tập trung họp khẩn! Chúng ta cần xử lý ngay các điểm nghẽn về tồn kho và kỹ thuật để không ảnh hưởng khách hàng đặt đơn 24 trên 7.`,
        screen: '🚨 HỌP KHẨN VẬN HÀNH',
      },
      {
        role: '@Warehouse',
        text: topLow
          ? `Báo cáo sếp, hiện kho có ${lowItems.length} mã hàng tồn thấp, đặc biệt mã ${topLow.name} chỉ còn ${topLow.stock} sản phẩm. Em đã lên phiếu đề xuất nhập bổ sung ngay ạ.`
          : `Báo cáo sếp, toàn bộ kệ kho 3D hiện đang đủ hàng ổn định, đội giao vận và shipper luôn sẵn sàng xuất đơn ngay ạ.`,
        screen: '📦 KIỂM KÊ KHO 3D',
      },
      {
        role: '@CTO',
        text: `Về kỹ thuật, hệ thống cloud 24 trên 7 và 60 trợ lý AI đang giữ uptime 99 phẩy 99 phần trăm. Hiện còn ${openTickets} ticket kỹ thuật, đội Dev và DevOps đang xử lý dứt điểm trong ngày.`,
        screen: `⚙️ ${openTickets} TICKET KỸ THUẬT`,
      },
      {
        role: '@Sales',
        text: `Đội Sales sẽ ưu tiên tư vấn các mã còn nhiều hàng trong lúc chờ nhập kho và giữ liên lạc sát với các khách hàng lớn ạ.`,
        screen: '🤝 ĐIỀU PHỐI ĐƠN',
      },
      {
        role: '@CEO',
        text: `Nhất trí phương án này! ${ctoName} bảo đảm server chạy mượt tuyệt đối, bộ phận kho bổ sung hàng kịp thời. Chúc anh em xử lý thật nhanh gọn nhé!`,
        screen: '✅ ĐÃ CHỐT PHƯƠNG ÁN',
      },
    ];
  }

  // Default: STANDUP (Daily Standup)
  return [
    {
      role: '@CEO',
      text: `Chào buổi làm việc cả nhà ${company}! Chúng ta họp giao ban nhanh. Doanh thu hiện tại đạt ${formatRevenueNatural(totalRev)}, tương đương ${revPct} phần trăm mục tiêu. Mời các trưởng phòng báo cáo ngắn gọn.`,
      screen: '☀️ DAILY STANDUP',
    },
    {
      role: '@Sales',
      text: topLow
        ? `Dạ thưa sếp, phòng kinh doanh đã ghi nhận ${orderCount} đơn hàng. Tuy nhiên có ${lowItems.length} mã hàng sắp hết như ${topLow.name}, em đã báo thủ kho nhập thêm ạ.`
        : `Dạ thưa sếp, phòng kinh doanh đã chốt ${orderCount} đơn hàng và tồn kho toàn hệ thống đều đang rất ổn định ạ.`,
      screen: '📈 BÁO CÁO SALES',
    },
    {
      role: '@CMO',
      text: `Phòng Marketing đã sẵn sàng ${Math.max(1, videoCount)} video AI giới thiệu sản phẩm chuẩn TikTok, hôm nay sẽ tiếp tục kéo thêm khách hàng mới vào hệ thống CRM ạ.`,
      screen: '🎬 BÁO CÁO MARKETING',
    },
    {
      role: '@CFO',
      text: `Báo cáo tài chính: sổ quỹ và chuyển khoản VietQR đang khớp 100 phần trăm. ${cfoName} đang theo dõi tổng công nợ ${formatRevenueNatural(totalDebt)} và chuẩn bị báo cáo gửi Zalo cuối ngày.`,
      screen: '💰 BÁO CÁO TÀI CHÍNH',
    },
    {
      role: '@CTO',
      text: `Phòng kỹ thuật báo cáo: cả 4 tầng hệ thống, Bot Zalo tự động và cụm máy chủ hoạt động ổn định. Đội kỹ thuật sẽ hoàn tất ${openTickets} đầu việc còn lại trước cuối ngày ạ.`,
      screen: '🖥️ BÁO CÁO KỸ THUẬT',
    },
    {
      role: '@COO',
      text: `Cảm ơn các trưởng phòng! Mọi người bám sát bảng Kanban và giữ nhịp phối hợp liên phòng thật mượt nhé. Chúc toàn công ty một ngày bùng nổ doanh số!`,
      screen: '🚀 TRIỂN KHAI NGAY',
    },
  ];
}

function applySpeakingVisual(role: AgentRole, text: string, screen?: string) {
  const office = useOfficeStore.getState();
  office.pushLocalOfficeChat({
    category: 'DIALOGUE',
    sender: role,
    text,
  });
  office.recordAgentAction(role, `Phát biểu: "${text.slice(0, 52)}"`);
  office.dispatchAutonomousAction({
    kind: 'DESK_WORK',
    agent: role,
    speech: text.slice(0, 90),
    screen: screen || '🎙️ ĐANG PHÁT BIỂU',
    animation: 'presenting',
  });
}

let lastAutoDelegationVoiceAt = 0;

/**
 * Starts a strictly sequential multi-speaker meeting in the 3D conference room (1 person speaks at a time!).
 */
export function startVoicedMeeting(
  topic: MeetingTopic = 'STANDUP',
  options?: { forceEnableVoice?: boolean; focusCamera?: boolean }
) {
  const office = useOfficeStore.getState();
  if (options?.forceEnableVoice && audioManager.getVoiceMode() === 'OFF') {
    // Enable silently so no welcome announcement collides with @CEO opening the meeting!
    office.setVoiceMode('FOCUS', { silent: true });
  }

  const label =
    topic === 'TECH_AI_4FLOORS'
      ? '🤖 Họp R&D AI & Toàn Tòa Nhà 4 Tầng'
      : topic === 'SALES_MARKETING'
      ? '📈 Họp đẩy doanh số & Marketing'
      : topic === 'CRISIS_STOCK'
      ? '🚨 Họp khẩn Vận hành & Tồn kho'
      : '☀️ Họp giao ban sáng (Daily Standup)';

  // Trigger physical gathering in 3D conference room (18 leaders gather around the conference table & stay until /endmeeting!)
  const ws = office.ws;
  if (ws && ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify({ type: 'COMMAND', text: `/standup ${label}` }));
  }

  if (options?.focusCamera) {
    office.setActiveFloor(1);
    office.setFocusZone('ZONE_MEETING');
  }

  office.addNotification('info', `🎙️ Đang mở phiên ${label} (từng người phát biểu lần lượt)!`);
  audioManager.playNotification();

  const turns = buildMeetingTurns(topic);
  if (audioManager.getVoiceMode() === 'OFF') {
    applySpeakingVisual(turns[0].role, turns[0].text, turns[0].screen);
    return;
  }

  // Give Floor 1 leaders ~1.4s to stream into the conference room before @CEO begins speaking
  window.setTimeout(() => {
    audioManager.enqueueDialogueSequence(
      turns.map((turn, idx) => ({
        role: turn.role,
        text: turn.text,
        pauseAfterMs: idx === turns.length - 1 ? 350 : 720,
        onStart: () => applySpeakingVisual(turn.role, turn.text, turn.screen),
        onEnd:
          idx === turns.length - 1
            ? () => {
                const st = useOfficeStore.getState();
                st.addNotification('success', `✅ Kết thúc ${label} — Mọi người quay về bàn triển khai!`);
                if (st.ws && st.ws.readyState === WebSocket.OPEN) {
                  st.ws.send(JSON.stringify({ type: 'COMMAND', text: '/endmeeting' }));
                }
              }
            : undefined,
      })),
      'MEETING',
      true
    );
  }, 1400);
}

const STAFF_ACK_TEMPLATES: Partial<Record<AgentRole, string[]>> = {
  '@Sales': [
    'Dạ rõ thưa sếp! Em mở quầy POS kiểm tra và chốt đơn ngay lập tức ạ.',
    'Vâng sếp yên tâm! Đội kinh doanh nhận lệnh và báo cáo số liệu ngay ạ.',
  ],
  '@CMO': [
    'Dạ nhận lệnh sếp! Em triển khai ngay trên AI Video Studio và đẩy chiến dịch liền ạ.',
    'Ok sếp ơi! Phòng Marketing lên kịch bản và chạy ngay trong hôm nay ạ.',
  ],
  '@CFO': ['Dạ rõ thưa sếp! Em đối soát sổ quỹ, công nợ và gửi báo cáo chi tiết ngay ạ.'],
  '@CTO': ['Rõ thưa sếp! Đội kỹ thuật tiếp nhận và triển khai kiểm tra hệ thống ngay bây giờ ạ.'],
  '@Dev': ['Dạ em nhận task ngay! Em tối ưu code và cập nhật tiến độ lên Kanban liền ạ.'],
  '@CS': ['Dạ vâng sếp! Em vào hộp thư khách hàng xử lý phản hồi ngay không để khách đợi ạ.'],
  '@HR': ['Dạ rõ thưa sếp! Phòng nhân sự tiếp nhận và điều phối ngay cho toàn thể 60 anh em ạ.'],
  '@Warehouse': ['Dạ em ra kệ kho 3D kiểm tra tồn và chuẩn bị bàn giao shipper ngay ạ.'],
};

/**
 * Voices a strict 2-turn Boss → Staff delegation (Turn 1 finishes completely -> 620ms breath -> Turn 2 Staff replies).
 */
export function speakBossDelegation(
  assigneeRole: AgentRole,
  taskTitle: string,
  priority: 'P0' | 'P1' | 'P2' = 'P1',
  bossRole: AgentRole = '@CEO'
) {
  if (audioManager.getVoiceMode() === 'OFF') return;

  const staffIdentity = getCharacterIdentity(assigneeRole);
  const cleanTitle = taskTitle.trim().slice(0, 120);
  const urgencyPhrase =
    priority === 'P0'
      ? 'việc khẩn cấp ưu tiên cao nhất'
      : priority === 'P1'
      ? 'đầu việc ưu tiên cao'
      : 'nhiệm vụ mới';

  const speakerBoss: AgentRole = assigneeRole === bossRole ? '@COO' : bossRole;
  const bossLine = `${staffIdentity.displayName} ơi, có ${urgencyPhrase}: ${cleanTitle}. Em xử lý sớm và cập nhật tiến độ cho anh nhé!`;

  const ackPool = STAFF_ACK_TEMPLATES[assigneeRole] || [
    `Dạ rõ thưa sếp! Em ${staffIdentity.displayName} đã nhận việc và triển khai ngay trên bảng Kanban ạ!`,
    `Vâng thưa sếp! Em bắt tay vào làm ngay và báo cáo lại khi hoàn thành ạ!`,
  ];
  const staffLine = ackPool[Math.floor(Math.random() * ackPool.length)];

  audioManager.enqueueDialogueSequence(
    [
      {
        role: speakerBoss,
        text: bossLine,
        pauseAfterMs: 620,
        onStart: () => {
          useOfficeStore.getState().pushLocalOfficeChat({
            category: 'CHAIRMAN',
            sender: speakerBoss,
            target: assigneeRole,
            text: bossLine,
          });
        },
      },
      {
        role: assigneeRole,
        text: staffLine,
        pauseAfterMs: 320,
        onStart: () => {
          useOfficeStore.getState().pushLocalOfficeChat({
            category: 'DIALOGUE',
            sender: assigneeRole,
            target: speakerBoss,
            text: staffLine,
          });
        },
      },
    ],
    'URGENT',
    false
  );
}

/**
 * 1-Click Direct Voice Report from ANY of the 60 characters (triggered from AgentDrawer).
 */
export function speakAgentQuickReport(role: AgentRole) {
  const office = useOfficeStore.getState();
  if (audioManager.getVoiceMode() === 'OFF') {
    office.setVoiceMode('FOCUS', { silent: true });
  }

  const identity = getCharacterIdentity(role);
  const def = AGENTS.find((a) => a.id === role);
  const tel = office.agents[role];
  const vital = office.agentVitals[role];
  const zoneName = def ? ZONES[def.zone]?.name || 'văn phòng' : 'văn phòng';
  const taskLine =
    tel?.currentTask || tel?.screen_display?.replace(/^[^\p{L}\p{N}]+/u, '').trim() || 'vận hành quy trình tự động';
  const energy = vital?.energy ?? 85;
  const doneCount = office.kanban.filter((t) => t.assignee === role && t.status === 'DONE').length;

  const text = `Dạ chào Chủ tịch, em là ${identity.displayName}, phụ trách ${identity.title} tại ${zoneName}. Hiện em đang xử lý ${taskLine}, năng lượng đạt ${energy} phần trăm và đã hoàn thành ${doneCount} đầu việc trên bảng Kanban ạ!`;

  audioManager.enqueueSpeech({
    role,
    text,
    priority: 'URGENT',
    pauseAfterMs: 350,
    onStart: () => applySpeakingVisual(role, text, `🎙️ BÁO CÁO CHỦ TỊCH`),
  });
}

/**
 * Voices autonomous 2-agent dialogue ONLY when nobody else is speaking (strict zero-overlap rule).
 */
export function speakAutonomousDialogue(from: AgentRole, to: AgentRole, line1: string, line2: string) {
  const mode = audioManager.getVoiceMode();
  if (mode === 'OFF') return;
  // Strictly wait until office is completely quiet before starting an autonomous conversation
  if (audioManager.isBusySpeaking()) return;

  const isBossSpeaking = BOSS_ROLES.has(from);
  const now = Date.now();

  if (mode === 'FOCUS') {
    if (!isBossSpeaking) return;
    if (now - lastAutoDelegationVoiceAt < 50_000) return;
    lastAutoDelegationVoiceAt = now;
  } else {
    if (now - lastAutoDelegationVoiceAt < 22_000) return;
    lastAutoDelegationVoiceAt = now;
  }

  audioManager.enqueueDialogueSequence(
    [
      { role: from, text: line1, pauseAfterMs: 650 },
      { role: to, text: line2, pauseAfterMs: 350 },
    ],
    isBossSpeaking ? 'MEETING' : 'AMBIENT',
    false
  );
}

/**
 * Pillar 2B: Live Executive Voice-to-Voice 3D Meeting
 * Sends Chairman's spoken/typed question to Gemini 3 -> gathers 3D leaders -> plays real-data multi-speaker answers sequentially!
 */
export async function startLiveChairmanVoiceMeeting(question: string): Promise<{
  ok: boolean;
  topicTitle: string;
  source: string;
  turns: MeetingTurn[];
}> {
  const office = useOfficeStore.getState();
  if (audioManager.getVoiceMode() === 'OFF') {
    office.setVoiceMode('FOCUS', { silent: true });
  }

  const cleanQ = question.trim() || 'Đánh giá doanh thu hôm nay và đề xuất giải pháp đẩy đơn nhanh nhất';

  // Physically gather leadership in 3D conference room
  const ws = office.ws;
  if (ws && ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify({ type: 'COMMAND', text: `/standup 🎙️ Họp trực tiếp: ${cleanQ.slice(0, 42)}` }));
  }
  office.setActiveFloor(1);
  office.setFocusZone('ZONE_MEETING');
  office.pushLocalOfficeChat({
    category: 'CHAIRMAN',
    sender: 'Chairman',
    text: `🎙️ [Họp trực tiếp] ${cleanQ}`,
  });

  let turns: MeetingTurn[] = [];
  let topicTitle = cleanQ.slice(0, 48);
  let source = 'gemini-3';

  try {
    const resp = await fetch(`${BACKEND_ORIGIN}/api/ai/live-meeting`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ question: cleanQ }),
    });
    const data = (await resp.json()) as {
      ok?: boolean;
      topicTitle?: string;
      source?: string;
      turns?: MeetingTurn[];
    };
    if (data?.ok && Array.isArray(data.turns) && data.turns.length > 0) {
      turns = data.turns;
      topicTitle = data.topicTitle || topicTitle;
      source = data.source || source;
    }
  } catch {
    // fallback to live local turns
  }

  if (turns.length === 0) {
    turns = buildMeetingTurns('STANDUP').slice(0, 4);
    source = 'local-standup';
  }

  office.addNotification('info', `🎙️ Ban Giám Đốc đang thảo luận trực tiếp: "${topicTitle}"`);
  audioManager.playNotification();

  window.setTimeout(() => {
    audioManager.enqueueDialogueSequence(
      turns.map((turn, idx) => ({
        role: turn.role,
        text: turn.text,
        pauseAfterMs: idx < turns.length - 1 ? 680 : 400,
        onStart: () => {
          applySpeakingVisual(turn.role, turn.text, turn.screen);
          if (idx === turns.length - 1) {
            office.addNotification('success', `✅ Kết thúc phiên họp trực tiếp: ${topicTitle}`);
          }
        },
        onEnd:
          idx === turns.length - 1
            ? () => {
                const liveWs = useOfficeStore.getState().ws;
                if (liveWs && liveWs.readyState === WebSocket.OPEN) {
                  liveWs.send(JSON.stringify({ type: 'COMMAND', text: '/endmeeting' }));
                }
              }
            : undefined,
      })),
      'URGENT',
      true
    );
  }, 1100);

  return { ok: true, topicTitle, source, turns };
}
