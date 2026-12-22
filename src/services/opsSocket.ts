import { OpsMetricsPayload, useBusinessStore } from '../store/businessStore';
import { useOfficeStore } from '../store/officeStore';
import { AgentRole } from '../shared/officeData';
import { BACKEND_ORIGIN, BACKEND_WS_URL } from '../config/api';

const OPS_WS_URL = `${BACKEND_WS_URL}/ws-ops`;
const OPS_HTTP_URL = BACKEND_ORIGIN;
const RECONNECT_MS = 5000;
const CRISIS_COOLDOWN_MS = 45000;

class OpsSocketClient {
  private ws: WebSocket | null = null;
  private reconnectTimer: number | null = null;
  private active = false;
  private lastCrisisTriggerTs = 0;

  connect() {
    if (this.active) return;
    this.active = true;
    this.openSocket();
  }

  private openSocket() {
    if (!this.active) return;
    if (typeof window === 'undefined' || typeof WebSocket === 'undefined') return;

    try {
      const ws = new WebSocket(OPS_WS_URL);
      this.ws = ws;

      ws.onopen = () => {
        useBusinessStore.getState().setOpsConnected(true);
        useBusinessStore
          .getState()
          .addTechLog('PASS', `🟢 Đã kết nối CLAW3D LabOps Real Hardware Server (${OPS_WS_URL})`);
      };

      ws.onmessage = (event) => {
        try {
          const raw = JSON.parse(event.data) as Record<string, unknown>;
          if (raw?.type === 'WORKFLOW_STEP_EVENT') {
            const office = useOfficeStore.getState();
            const role = String(raw.role || '@COO') as AgentRole;
            const wfName = String(raw.workflowName || 'AI Workflow');
            const detail = String(raw.detail || raw.title || 'Đang thực thi bước tự động');
            office.pushLocalOfficeChat({
              category: 'DIALOGUE',
              sender: role,
              text: `🔗 [${wfName}] ${detail}`,
            });
            office.dispatchAutonomousAction({
              kind: 'DESK_WORK',
              agent: role,
              speech: detail.slice(0, 90),
              screen: `🔗 ${String(raw.title || 'WORKFLOW').slice(0, 22)}`,
              animation: 'presenting',
            });
            office.addNotification('info', `🔗 Workflow: ${role} — ${String(raw.title || detail).slice(0, 60)}`);
            return;
          }

          const data = raw as unknown as OpsMetricsPayload;
          if (data?.type !== 'OPS_METRICS') return;

          const biz = useBusinessStore.getState();
          biz.setOpsMetrics(data);

          // Automatic 3D CRISIS_REACTION if real CPU > 85% or any remote node is OFFLINE
          const wsNode = data.nodes.find((n) => n.role === 'WORKSTATION') || data.nodes[0];
          const offlineNodes = data.nodes.filter((n) => n.status === 'OFFLINE');
          const cpuOverload = typeof wsNode?.cpuPct === 'number' && wsNode.cpuPct > 85;

          if (cpuOverload || offlineNodes.length > 0) {
            const now = Date.now();
            if (now - this.lastCrisisTriggerTs >= CRISIS_COOLDOWN_MS) {
              this.lastCrisisTriggerTs = now;
              const reason =
                offlineNodes.length > 0
                  ? `Node ${offlineNodes.map((n) => n.name).join(', ')} OFFLINE!`
                  : `CPU máy thật quá tải ${wsNode?.cpuPct}%!`;

              const office = useOfficeStore.getState();
              biz.addTechLog('WARN', `🚨 LabOps Realtime Alert: ${reason} → Kích hoạt CRISIS_REACTION 3D!`);
              office.addNotification('crisis', `🚨 [LabOps Real Server] ${reason}`);
              if (!office.crisisActive) {
                office.sendCommand(`/crisis ${reason}`);
              }
            }
          }
        } catch {
          // ignore malformed frames
        }
      };

      ws.onerror = () => {
        // Silent fallback to simulated metrics when LabOps backend isn't running
      };

      ws.onclose = () => {
        this.ws = null;
        if (useBusinessStore.getState().opsLive.connected) {
          useBusinessStore.getState().setOpsConnected(false);
        }
        if (this.active) {
          this.scheduleReconnect();
        }
      };
    } catch {
      this.scheduleReconnect();
    }
  }

  private scheduleReconnect() {
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
    }
    this.reconnectTimer = window.setTimeout(() => {
      this.reconnectTimer = null;
      this.openSocket();
    }, RECONNECT_MS);
  }

  disconnect() {
    this.active = false;
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.ws) {
      try {
        this.ws.close();
      } catch {
        // ignore
      }
      this.ws = null;
    }
    useBusinessStore.getState().setOpsConnected(false);
  }
}

export const opsSocket = new OpsSocketClient();

export interface SendBriefResult {
  ok: boolean;
  sent: boolean;
  reason: string;
  brief?: string;
  updatedAt?: string;
}

export async function sendTelegramBriefNow(): Promise<SendBriefResult> {
  try {
    const res = await fetch(`${OPS_HTTP_URL}/api/ops/send-brief`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
    });
    const data = (await res.json()) as SendBriefResult;
    return data;
  } catch {
    return {
      ok: false,
      sent: false,
      reason: 'Không kết nối được tới LabOps Server (http://localhost:4000). Hãy chạy `npm run ops` hoặc `npm run dev:all`.',
    };
  }
}

export async function resolveOpsIncident(id: string): Promise<boolean> {
  try {
    const res = await fetch(`${OPS_HTTP_URL}/api/ops/resolve-incident`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id }),
    });
    const data = (await res.json()) as { ok?: boolean };
    return Boolean(data.ok);
  } catch {
    return false;
  }
}
