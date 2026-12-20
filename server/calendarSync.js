import fs from 'fs';
import { dataFilePath } from './dataDir.js';

const CALENDAR_FILE = dataFilePath('claw3d_calendar.json');

function getIctParts(date = new Date()) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Ho_Chi_Minh',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(date);
  const map = Object.fromEntries(parts.map((p) => [p.type, p.value]));
  return {
    dateKey: `${map.year}-${map.month}-${map.day}`,
    timeStr: `${map.hour}:${map.minute}`,
    minutesOfDay: Number(map.hour) * 60 + Number(map.minute),
  };
}

function loadStore() {
  try {
    if (fs.existsSync(CALENDAR_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(CALENDAR_FILE, 'utf-8'));
      return {
        icsUrl: String(parsed.icsUrl || process.env.GCAL_ICS_URL || '').trim(),
        events: Array.isArray(parsed.events) ? parsed.events : [],
        lastIcsSyncAt: parsed.lastIcsSyncAt || null,
      };
    }
  } catch {
    // ignore
  }
  return {
    icsUrl: (process.env.GCAL_ICS_URL || '').trim(),
    events: [],
    lastIcsSyncAt: null,
  };
}

function saveStore(data) {
  try {
    fs.writeFileSync(CALENDAR_FILE, JSON.stringify(data, null, 2), 'utf-8');
  } catch (err) {
    console.warn('[CalendarSync] Failed saving claw3d_calendar.json:', err.message);
  }
}

function parseIcsDateToIct(rawVal) {
  const val = String(rawVal || '').trim();
  // Format 1: 20261218T093000Z (UTC)
  const utcMatch = val.match(/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})Z$/);
  if (utcMatch) {
    const dt = new Date(
      Date.UTC(
        Number(utcMatch[1]),
        Number(utcMatch[2]) - 1,
        Number(utcMatch[3]),
        Number(utcMatch[4]),
        Number(utcMatch[5]),
        Number(utcMatch[6])
      )
    );
    const ict = getIctParts(dt);
    return { dateKey: ict.dateKey, startTime: ict.timeStr };
  }
  // Format 2: 20261218T093000 (local/floating)
  const localMatch = val.match(/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})/);
  if (localMatch) {
    return {
      dateKey: `${localMatch[1]}-${localMatch[2]}-${localMatch[3]}`,
      startTime: `${localMatch[4]}:${localMatch[5]}`,
    };
  }
  // Format 3: All-day 20261218
  const dayMatch = val.match(/^(\d{4})(\d{2})(\d{2})$/);
  if (dayMatch) {
    return {
      dateKey: `${dayMatch[1]}-${dayMatch[2]}-${dayMatch[3]}`,
      startTime: '08:00',
    };
  }
  return null;
}

function parseIcsEvents(icsText) {
  const unfolded = String(icsText || '').replace(/\r?\n[ \t]/g, '');
  const blocks = unfolded.split('BEGIN:VEVENT').slice(1);
  const parsed = [];
  for (const block of blocks) {
    const endIdx = block.indexOf('END:VEVENT');
    const body = endIdx >= 0 ? block.slice(0, endIdx) : block;
    const summaryMatch = body.match(/^SUMMARY(?:;[^:]*)?:(.*)$/m);
    const dtStartMatch = body.match(/^DTSTART(?:;[^:]*)?:(.*)$/m);
    const uidMatch = body.match(/^UID:(.*)$/m);
    if (!summaryMatch || !dtStartMatch) continue;
    const dt = parseIcsDateToIct(dtStartMatch[1]);
    if (!dt) continue;
    parsed.push({
      id: `ICS-${(uidMatch?.[1] || `${dt.dateKey}-${dt.startTime}`).trim().slice(0, 32)}`,
      title: summaryMatch[1].replace(/\\,/g, ',').replace(/\\n/g, ' ').trim().slice(0, 120),
      eventDate: dt.dateKey,
      startTime: dt.startTime,
      source: 'ICS',
      reminded: false,
    });
  }
  return parsed;
}

class CalendarSyncManager {
  constructor() {
    this.store = loadStore();
    this.icsCache = [];
    this.remindedKeys = new Set();
    this.reminderTimer = null;
    this.onRemind = null;
  }

  setReminderCallback(fn) {
    this.onRemind = typeof fn === 'function' ? fn : null;
  }

  getStatus() {
    return {
      ok: true,
      icsUrl: this.store.icsUrl,
      icsConfigured: Boolean(this.store.icsUrl),
      lastIcsSyncAt: this.store.lastIcsSyncAt,
      todayEvents: this.getTodayEvents(),
      upcomingEvents: this.getUpcomingEvents(),
    };
  }

  async setIcsUrl(url) {
    this.store.icsUrl = String(url || '').trim();
    saveStore(this.store);
    if (this.store.icsUrl) {
      return await this.syncFromIcs();
    }
    this.icsCache = [];
    return { ok: true, count: 0, message: 'Đã xóa link Google Calendar ICS.' };
  }

  async syncFromIcs() {
    if (!this.store.icsUrl) return { ok: false, error: 'Chưa nhập link lịch iCal (.ics).' };
    try {
      const resp = await fetch(this.store.icsUrl, { signal: AbortSignal.timeout(10000) });
      if (!resp.ok) return { ok: false, error: `Không tải được lịch ICS (HTTP ${resp.status}).` };
      const text = await resp.text();
      if (!text.includes('BEGIN:VCALENDAR')) {
        return { ok: false, error: 'Đường dẫn không phải định dạng iCal (.ics) hợp lệ.' };
      }
      this.icsCache = parseIcsEvents(text);
      this.store.lastIcsSyncAt = new Date().toLocaleTimeString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' });
      saveStore(this.store);
      return { ok: true, count: this.icsCache.length, syncedAt: this.store.lastIcsSyncAt };
    } catch (err) {
      return { ok: false, error: err?.message || 'Lỗi tải lịch Google Calendar (.ics)' };
    }
  }

  addEvent({ title, startTime, eventDate, source = 'MANUAL' }) {
    const cleanTitle = String(title || '').trim().slice(0, 120);
    const m = String(startTime || '').trim().match(/^([01]?\d|2[0-3]):([0-5]\d)$/);
    if (!cleanTitle || !m) {
      return { ok: false, error: 'Định dạng không hợp lệ. Ví dụ: 14:30 Họp đối tác chiến lược' };
    }
    const normalizedTime = `${m[1].padStart(2, '0')}:${m[2]}`;
    const dateKey = String(eventDate || '').match(/^\d{4}-\d{2}-\d{2}$/)
      ? eventDate
      : getIctParts().dateKey;

    const ev = {
      id: `CAL-${Date.now().toString().slice(-6)}`,
      title: cleanTitle,
      eventDate: dateKey,
      startTime: normalizedTime,
      source,
      reminded: false,
    };
    this.store.events.unshift(ev);
    this.store.events = this.store.events.slice(0, 100);
    saveStore(this.store);
    return { ok: true, event: ev };
  }

  removeEvent(id) {
    this.store.events = this.store.events.filter((e) => e.id !== id);
    saveStore(this.store);
    return { ok: true };
  }

  getTodayEvents() {
    const { dateKey } = getIctParts();
    const combined = [...this.store.events, ...this.icsCache].filter((e) => e.eventDate === dateKey);
    const dedup = new Map();
    for (const e of combined) dedup.set(`${e.eventDate}-${e.startTime}-${e.title}`, e);
    return Array.from(dedup.values()).sort((a, b) => a.startTime.localeCompare(b.startTime));
  }

  getUpcomingEvents() {
    const { dateKey } = getIctParts();
    const combined = [...this.store.events, ...this.icsCache].filter((e) => e.eventDate >= dateKey);
    return combined
      .sort((a, b) => `${a.eventDate} ${a.startTime}`.localeCompare(`${b.eventDate} ${b.startTime}`))
      .slice(0, 15);
  }

  startWatcher() {
    if (this.store.icsUrl) {
      void this.syncFromIcs();
    }
    if (this.reminderTimer) clearInterval(this.reminderTimer);
    let tick = 0;
    this.reminderTimer = setInterval(() => {
      tick++;
      // Refresh Google Calendar ICS every 15 minutes
      if (tick % 15 === 0 && this.store.icsUrl) {
        void this.syncFromIcs();
      }
      if (!this.onRemind) return;
      const { dateKey, minutesOfDay } = getIctParts();
      const todayEvents = this.getTodayEvents();
      for (const ev of todayEvents) {
        const [hh, mm] = ev.startTime.split(':').map(Number);
        const evMin = hh * 60 + mm;
        const diff = evMin - minutesOfDay;
        const key = `${dateKey}:${ev.id}`;
        if (diff >= 1 && diff <= 15 && !this.remindedKeys.has(key)) {
          this.remindedKeys.add(key);
          void this.onRemind(ev, diff);
        }
      }
    }, 60_000);
  }

  stopWatcher() {
    if (this.reminderTimer) {
      clearInterval(this.reminderTimer);
      this.reminderTimer = null;
    }
  }
}

export const calendarSync = new CalendarSyncManager();
