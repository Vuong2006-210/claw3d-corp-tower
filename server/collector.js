import fs from 'fs';
import path from 'path';
import os from 'os';
import { exec } from 'child_process';
import { promisify } from 'util';
import { fileURLToPath } from 'url';
import si from 'systeminformation';
import ping from 'ping';

const execAsync = promisify(exec);
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const HISTORY_FILE = path.join(__dirname, 'history.json');

const MAX_HISTORY_MS = 24 * 60 * 60 * 1000; // 24 hours
const SAMPLE_INTERVAL_MS = 5 * 60 * 1000; // 5 minutes
const WS_POLL_MS = 5000;
const REMOTE_POLL_MS = 15000;

function formatICT(date = new Date()) {
  return date.toLocaleString('vi-VN', {
    timeZone: 'Asia/Ho_Chi_Minh',
    hour12: false,
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

function round(val, digits = 1) {
  if (typeof val !== 'number' || Number.isNaN(val)) return 0;
  const p = Math.pow(10, digits);
  return Math.round(val * p) / p;
}

function parseRemoteNodesEnv() {
  const raw = process.env.REMOTE_NODES;
  if (!raw || !raw.trim()) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((n) => n && typeof n.host === 'string' && n.host.trim().length > 0)
      .map((n, idx) => ({
        id: String(n.id || `rack-${idx + 1}`),
        name: String(n.name || n.host),
        host: String(n.host).trim(),
        role: String(n.role || 'RACK'),
        status: 'CHECKING',
        latencyMs: null,
        missedPings: 0,
        lastSeen: null,
        cpuPct: null,
        ramUsedGB: null,
        ramTotalGB: null,
        gpuLoadPct: null,
        gpuTempC: null,
        diskUsedTB: null,
        diskTotalTB: null,
      }));
  } catch (err) {
    console.warn('[LabOps Collector] Invalid REMOTE_NODES JSON in .env:', err.message);
    return [];
  }
}

async function queryNvidiaSmi() {
  try {
    const { stdout } = await execAsync(
      'nvidia-smi --query-gpu=name,utilization.gpu,temperature.gpu,memory.used,memory.total --format=csv,noheader,nounits',
      { timeout: 3000, windowsHide: true }
    );
    const lines = stdout
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length === 0) return null;

    const gpus = lines.map((line) => {
      const parts = line.split(',').map((p) => p.trim());
      const load = Number(parts[1]);
      const temp = Number(parts[2]);
      const vramUsed = Number(parts[3]);
      const vramTotal = Number(parts[4]);
      return {
        name: parts[0] || 'NVIDIA GPU',
        loadPct: Number.isFinite(load) ? round(load, 1) : null,
        tempC: Number.isFinite(temp) ? round(temp, 1) : null,
        vramUsedMB: Number.isFinite(vramUsed) ? Math.round(vramUsed) : null,
        vramTotalMB: Number.isFinite(vramTotal) ? Math.round(vramTotal) : null,
        source: 'nvidia-smi',
      };
    });
    return gpus[0];
  } catch {
    return null;
  }
}

async function queryGpuFallback() {
  try {
    const graphics = await si.graphics();
    const ctrl = graphics?.controllers?.[0];
    if (!ctrl) {
      return {
        name: 'N/A',
        loadPct: null,
        tempC: null,
        vramUsedMB: null,
        vramTotalMB: null,
        source: 'none',
      };
    }
    return {
      name: ctrl.model || ctrl.vendor || 'Integrated GPU',
      loadPct: typeof ctrl.utilizationGpu === 'number' ? round(ctrl.utilizationGpu, 1) : null,
      tempC: typeof ctrl.temperatureGpu === 'number' ? round(ctrl.temperatureGpu, 1) : null,
      vramUsedMB: typeof ctrl.memoryUsed === 'number' ? Math.round(ctrl.memoryUsed) : null,
      vramTotalMB: typeof ctrl.vram === 'number' ? Math.round(ctrl.vram) : null,
      source: 'systeminformation',
    };
  } catch {
    return {
      name: 'N/A',
      loadPct: null,
      tempC: null,
      vramUsedMB: null,
      vramTotalMB: null,
      source: 'none',
    };
  }
}

export class HardwareCollector {
  constructor() {
    this.staticInfo = {
      hostname: os.hostname(),
      platform: `${os.type()} ${os.release()}`,
      arch: os.arch(),
      cpuBrand: os.cpus()?.[0]?.model || 'Unknown CPU',
      cpuCores: os.cpus()?.length || 1,
    };

    this.workstation = {
      id: 'workstation',
      name: os.hostname() || 'CLAW3D-WS',
      host: '127.0.0.1',
      role: 'WORKSTATION',
      status: 'ONLINE',
      cpuPct: 0,
      cpuBrand: this.staticInfo.cpuBrand,
      cpuCores: this.staticInfo.cpuCores,
      ramUsedGB: 0,
      ramTotalGB: round(os.totalmem() / 1024 ** 3, 2),
      ramPct: 0,
      diskUsedTB: 0,
      diskTotalTB: 0,
      diskUsedGB: 0,
      diskTotalGB: 0,
      diskPct: 0,
      gpuName: 'Detecting...',
      gpuLoadPct: null,
      gpuTempC: null,
      gpuVramUsedMB: null,
      gpuVramTotalMB: null,
      gpuSource: 'pending',
      activeJobs: 0,
      totalProcesses: 0,
      uptimeHours: round(os.uptime() / 3600, 1),
      latencyMs: 0,
      lastSeen: formatICT(),
    };

    this.remoteNodes = parseRemoteNodesEnv();
    this.topProcesses = [];
    this.incidents = [];
    this.history = this.loadHistory();
    this.lastSampleTs = this.history.length > 0 ? this.history[this.history.length - 1].ts : 0;
    this.alertListeners = [];
    this.wsTimer = null;
    this.remoteTimer = null;
    this.collectingWs = false;
    this.collectingRemote = false;
  }

  onAlert(listener) {
    this.alertListeners.push(listener);
  }

  emitAlert(alertPayload) {
    for (const fn of this.alertListeners) {
      try {
        fn(alertPayload);
      } catch (err) {
        console.error('[LabOps Collector] Alert listener error:', err.message);
      }
    }
  }

  loadHistory() {
    try {
      if (!fs.existsSync(HISTORY_FILE)) return [];
      const raw = fs.readFileSync(HISTORY_FILE, 'utf-8');
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];
      const cutoff = Date.now() - MAX_HISTORY_MS;
      return parsed.filter((s) => s && typeof s.ts === 'number' && s.ts >= cutoff);
    } catch {
      return [];
    }
  }

  saveHistory() {
    try {
      const cutoff = Date.now() - MAX_HISTORY_MS;
      this.history = this.history.filter((s) => s.ts >= cutoff);
      fs.writeFileSync(HISTORY_FILE, JSON.stringify(this.history, null, 2), 'utf-8');
    } catch (err) {
      console.warn('[LabOps Collector] Failed writing history.json:', err.message);
    }
  }

  maybeRecordHistorySample(force = false) {
    const now = Date.now();
    if (!force && now - this.lastSampleTs < SAMPLE_INTERVAL_MS) return;
    this.lastSampleTs = now;
    this.history.push({
      ts: now,
      time: formatICT(new Date(now)),
      cpuPct: this.workstation.cpuPct,
      ramUsedGB: this.workstation.ramUsedGB,
      diskUsedGB: this.workstation.diskUsedGB,
      gpuLoadPct: this.workstation.gpuLoadPct,
      gpuTempC: this.workstation.gpuTempC,
    });
    this.saveHistory();
  }

  computeDelta24h() {
    const samples = this.history.length;
    if (samples === 0) {
      return {
        samples: 0,
        cpuAvgPct: this.workstation.cpuPct,
        cpuDeltaPct: 0,
        ramAvgGiB: this.workstation.ramUsedGB,
        ramDeltaGiB: 0,
        diskDeltaGB: 0,
        windowHours: 0,
      };
    }

    const first = this.history[0];
    const latest = this.history[samples - 1];
    const windowHours = round((latest.ts - first.ts) / 3600000, 1);

    const mid = Math.max(1, Math.floor(samples / 2));
    const earlier = this.history.slice(0, mid);
    const recent = samples > 1 ? this.history.slice(mid) : this.history;

    const avg = (arr, key) =>
      arr.length === 0 ? 0 : arr.reduce((sum, item) => sum + (Number(item[key]) || 0), 0) / arr.length;

    const cpuEarlier = avg(earlier, 'cpuPct');
    const cpuRecent = avg(recent, 'cpuPct');
    const ramEarlier = avg(earlier, 'ramUsedGB');
    const ramRecent = avg(recent, 'ramUsedGB');

    return {
      samples,
      cpuAvgPct: round(avg(this.history, 'cpuPct'), 1),
      cpuDeltaPct: samples > 1 ? round(cpuRecent - cpuEarlier, 1) : 0,
      ramAvgGiB: round(avg(this.history, 'ramUsedGB'), 2),
      ramDeltaGiB: samples > 1 ? round(ramRecent - ramEarlier, 2) : 0,
      diskDeltaGB: samples > 1 ? round((latest.diskUsedGB || 0) - (first.diskUsedGB || 0), 2) : 0,
      windowHours,
    };
  }

  upsertIncident(key, severity, nodeId, title, detail) {
    const existing = this.incidents.find((i) => i.key === key && i.status === 'OPEN');
    if (existing) {
      existing.detail = detail;
      existing.updatedAt = formatICT();
      return { incident: existing, isNew: false };
    }
    const inc = {
      id: `inc-${Date.now().toString(36).slice(-5)}-${Math.random().toString(36).slice(2, 5)}`,
      key,
      severity,
      nodeId,
      title,
      detail,
      status: 'OPEN',
      createdAt: formatICT(),
      updatedAt: formatICT(),
      resolvedAt: null,
    };
    this.incidents = [inc, ...this.incidents].slice(0, 40);
    return { incident: inc, isNew: true };
  }

  resolveIncidentByKey(key) {
    const existing = this.incidents.find((i) => i.key === key && i.status === 'OPEN');
    if (existing) {
      existing.status = 'RESOLVED';
      existing.resolvedAt = formatICT();
      existing.updatedAt = formatICT();
      return existing;
    }
    return null;
  }

  resolveIncidentById(id) {
    const existing = this.incidents.find((i) => i.id === id);
    if (!existing) return null;
    existing.status = 'RESOLVED';
    existing.resolvedAt = formatICT();
    existing.updatedAt = formatICT();
    return existing;
  }

  async collectWorkstation() {
    if (this.collectingWs) return;
    this.collectingWs = true;
    try {
      const [loadData, memData, fsData, procData, nvidiaGpu] = await Promise.all([
        si.currentLoad().catch(() => null),
        si.mem().catch(() => null),
        si.fsSize().catch(() => []),
        si.processes().catch(() => null),
        queryNvidiaSmi(),
      ]);

      const gpu = nvidiaGpu || (await queryGpuFallback());

      // CPU
      const cpuPct = loadData ? round(loadData.currentLoad, 1) : this.workstation.cpuPct;

      // RAM (use active memory when available for realistic OS pressure, fallback to used)
      const totalBytes = memData?.total || os.totalmem();
      const usedBytes =
        memData && typeof memData.active === 'number' && memData.active > 0
          ? memData.active
          : memData?.used || totalBytes - os.freemem();
      const ramTotalGB = round(totalBytes / 1024 ** 3, 2);
      const ramUsedGB = round(usedBytes / 1024 ** 3, 2);
      const ramPct = totalBytes > 0 ? round((usedBytes / totalBytes) * 100, 1) : 0;

      // Disk (deduplicate mounts / drives cleanly)
      const validDisks = Array.isArray(fsData)
        ? fsData.filter((d) => d && typeof d.size === 'number' && d.size > 1024 ** 3)
        : [];
      const seenMounts = new Set();
      let diskTotalBytes = 0;
      let diskUsedBytes = 0;
      for (const d of validDisks) {
        const key = `${d.fs || ''}-${d.mount || ''}`;
        if (seenMounts.has(key)) continue;
        seenMounts.add(key);
        diskTotalBytes += d.size || 0;
        diskUsedBytes += d.used || 0;
      }
      const diskTotalGB = round(diskTotalBytes / 1024 ** 3, 1);
      const diskUsedGB = round(diskUsedBytes / 1024 ** 3, 1);
      const diskTotalTB = round(diskTotalBytes / 1024 ** 4, 2);
      const diskUsedTB = round(diskUsedBytes / 1024 ** 4, 2);
      const diskPct = diskTotalBytes > 0 ? round((diskUsedBytes / diskTotalBytes) * 100, 1) : 0;

      // Processes / Active Heavy Jobs
      const list = Array.isArray(procData?.list) ? procData.list : [];
      const heavyJobs = list.filter((p) => (p.cpu || 0) >= 1.5 || (p.mem || 0) >= 2.0);
      const sortedProcs = [...list]
        .sort((a, b) => (b.cpu || 0) * 2 + (b.mem || 0) - ((a.cpu || 0) * 2 + (a.mem || 0)))
        .slice(0, 5)
        .map((p) => ({
          pid: p.pid,
          name: p.name || 'unknown',
          cpuPct: round(p.cpu || 0, 1),
          memPct: round(p.mem || 0, 1),
          memMB: round((p.memRss || 0) / 1024, 1),
          state: p.state || 'running',
        }));

      this.topProcesses = sortedProcs;

      this.workstation = {
        ...this.workstation,
        status: 'ONLINE',
        cpuPct,
        ramUsedGB,
        ramTotalGB,
        ramPct,
        diskUsedGB,
        diskTotalGB,
        diskUsedTB,
        diskTotalTB,
        diskPct,
        gpuName: gpu.name,
        gpuLoadPct: gpu.loadPct,
        gpuTempC: gpu.tempC,
        gpuVramUsedMB: gpu.vramUsedMB,
        gpuVramTotalMB: gpu.vramTotalMB,
        gpuSource: gpu.source,
        activeJobs: heavyJobs.length,
        totalProcesses: procData?.all || list.length,
        uptimeHours: round(os.uptime() / 3600, 1),
        lastSeen: formatICT(),
      };

      // Record initial sample immediately if history is empty, otherwise every 5 minutes
      this.maybeRecordHistorySample(this.history.length === 0);

      // Evaluate P0 Hardware Alerts
      if (cpuPct > 90) {
        const { incident } = this.upsertIncident(
          'ws-cpu-high',
          'P0',
          this.workstation.id,
          `CPU quá tải ${cpuPct}% trên ${this.workstation.name}`,
          `CPU load vượt ngưỡng 90% (${cpuPct}%). Active jobs: ${heavyJobs.length}.`
        );
        this.emitAlert({
          key: 'ws-cpu-high',
          severity: 'P0',
          node: this.workstation,
          incident,
          message: `CPU trên ${this.workstation.name} đạt ${cpuPct}% (> 90%)`,
        });
      } else if (cpuPct < 80) {
        this.resolveIncidentByKey('ws-cpu-high');
      }

      if (ramPct > 90) {
        const { incident } = this.upsertIncident(
          'ws-ram-high',
          'P0',
          this.workstation.id,
          `RAM quá tải ${ramPct}% (${ramUsedGB}/${ramTotalGB} GB)`,
          `Bộ nhớ RAM trên ${this.workstation.name} vượt 90%.`
        );
        this.emitAlert({
          key: 'ws-ram-high',
          severity: 'P0',
          node: this.workstation,
          incident,
          message: `RAM trên ${this.workstation.name} đạt ${ramPct}% (${ramUsedGB}/${ramTotalGB} GB)`,
        });
      } else if (ramPct < 82) {
        this.resolveIncidentByKey('ws-ram-high');
      }

      if (typeof gpu.tempC === 'number' && gpu.tempC > 85) {
        const { incident } = this.upsertIncident(
          'ws-gpu-temp',
          'P0',
          this.workstation.id,
          `GPU quá nhiệt ${gpu.tempC}°C (${gpu.name})`,
          `Nhiệt độ GPU vượt ngưỡng an toàn 85°C.`
        );
        this.emitAlert({
          key: 'ws-gpu-temp',
          severity: 'P0',
          node: this.workstation,
          incident,
          message: `GPU ${gpu.name} trên ${this.workstation.name} nóng ${gpu.tempC}°C (> 85°C)`,
        });
      } else if (typeof gpu.tempC === 'number' && gpu.tempC < 78) {
        this.resolveIncidentByKey('ws-gpu-temp');
      }
    } catch (err) {
      console.error('[LabOps Collector] Workstation collection error:', err.message);
    } finally {
      this.collectingWs = false;
    }
  }

  async collectRemoteNodes() {
    if (this.collectingRemote || this.remoteNodes.length === 0) return;
    this.collectingRemote = true;
    try {
      await Promise.all(
        this.remoteNodes.map(async (node) => {
          try {
            const res = await ping.promise.probe(node.host, { timeout: 3 });
            if (res.alive) {
              node.missedPings = 0;
              node.status = 'ONLINE';
              node.latencyMs =
                res.time && res.time !== 'unknown' ? round(Number(res.time), 1) : 1;
              node.lastSeen = formatICT();
              this.resolveIncidentByKey(`node-offline-${node.id}`);
            } else {
              node.missedPings += 1;
              node.latencyMs = null;
              if (node.missedPings >= 2) {
                node.status = 'OFFLINE';
                const { incident } = this.upsertIncident(
                  `node-offline-${node.id}`,
                  'P0',
                  node.id,
                  `Node ${node.name} (${node.host}) mất kết nối (OFFLINE)`,
                  `Ping thất bại ${node.missedPings} lần liên tiếp tới ${node.host}.`
                );
                this.emitAlert({
                  key: `node-offline-${node.id}`,
                  severity: 'P0',
                  node,
                  incident,
                  message: `Node phụ ${node.name} (${node.host}) OFFLINE (${node.missedPings} lần ping lỗi liên tiếp)`,
                });
              } else {
                node.status = 'DEGRADED';
              }
            }
          } catch {
            node.missedPings += 1;
            if (node.missedPings >= 2) {
              node.status = 'OFFLINE';
            }
          }
        })
      );
    } finally {
      this.collectingRemote = false;
    }
  }

  getSnapshot() {
    const nodes = [this.workstation, ...this.remoteNodes];
    const openIncidents = this.incidents.filter((i) => i.status === 'OPEN');
    const onlineCount = nodes.filter((n) => n.status === 'ONLINE').length;
    const p0Count = openIncidents.filter((i) => i.severity === 'P0').length;
    const p1Count = openIncidents.filter((i) => i.severity === 'P1').length;

    return {
      verdict: p0Count > 0 ? 'CRITICAL' : p1Count > 0 ? 'WARNING' : 'OK',
      onlineCount,
      totalNodes: nodes.length,
      p0Count,
      p1Count,
      nodes,
      incidents: this.incidents,
      openIncidents,
      delta24h: this.computeDelta24h(),
      topProcesses: this.topProcesses,
      updatedAt: formatICT(),
      timestamp: Date.now(),
    };
  }

  async start() {
    await this.collectWorkstation();
    await this.collectRemoteNodes();
    this.wsTimer = setInterval(() => this.collectWorkstation(), WS_POLL_MS);
    this.remoteTimer = setInterval(() => this.collectRemoteNodes(), REMOTE_POLL_MS);
    console.log(
      `[LabOps Collector] Started — WS=${this.workstation.name} (${this.workstation.cpuCores} cores, ${this.workstation.ramTotalGB}GB RAM, GPU=${this.workstation.gpuName}), Remote nodes=${this.remoteNodes.length}`
    );
  }

  stop() {
    if (this.wsTimer) clearInterval(this.wsTimer);
    if (this.remoteTimer) clearInterval(this.remoteTimer);
  }
}
