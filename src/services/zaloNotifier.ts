import { ZALO_API_BASE } from '../config/api';

export type ZaloNotifyCategory = 'order' | 'alert' | 'video' | 'system' | 'stock' | 'debt' | 'milestone';

/**
 * Fire-and-forget automatic push notification bridge to the Backend Zalo Bot (:4000).
 * Server-side enforces alert toggles, per-category anti-spam cooldowns, Quiet Hours, and role routing.
 */
export function pushZaloAutoNotification(
  category: ZaloNotifyCategory,
  title: string,
  body: string,
  opts?: { severity?: 'P0' | 'P1' | 'INFO'; amountVnd?: number; bypassCooldown?: boolean }
): void {
  if (typeof fetch === 'undefined') return;
  void fetch(`${ZALO_API_BASE}/notify`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      category,
      title,
      body,
      severity: opts?.severity || (category === 'alert' ? 'P0' : 'INFO'),
      amountVnd: opts?.amountVnd,
      bypassCooldown: opts?.bypassCooldown,
    }),
  }).catch(() => {
    // Silent fallback when backend :4000 is offline
  });
}
