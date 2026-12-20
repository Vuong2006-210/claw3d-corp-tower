import { BACKEND_ORIGIN } from '../config/api';

export type AuthRole = 'chairman' | 'finance' | 'sales' | 'tech';

export interface AuthUser {
  id: string;
  username: string;
  displayName: string;
  role: AuthRole;
  allowedModules: string[];
  active: boolean;
}

const TOKEN_KEY = 'claw3d-auth-token-v1';

export function getAuthToken(): string {
  try {
    return localStorage.getItem(TOKEN_KEY) || '';
  } catch {
    return '';
  }
}

export function setAuthToken(token: string): void {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    // ignore storage restrictions
  }
}

export function getAuthHeaders(): Record<string, string> {
  const token = getAuthToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}

export async function fetchAuthStatus(): Promise<{
  ok: boolean;
  authGateEnabled: boolean;
  authenticated: boolean;
  user: AuthUser | null;
}> {
  try {
    const resp = await fetch(`${BACKEND_ORIGIN}/api/auth/status`, {
      headers: getAuthHeaders(),
    });
    if (!resp.ok) return { ok: false, authGateEnabled: false, authenticated: false, user: null };
    return (await resp.json()) as {
      ok: boolean;
      authGateEnabled: boolean;
      authenticated: boolean;
      user: AuthUser | null;
    };
  } catch {
    return { ok: false, authGateEnabled: false, authenticated: false, user: null };
  }
}

export async function loginWithPassword(
  username: string,
  password: string
): Promise<{ ok: boolean; user?: AuthUser; error?: string }> {
  try {
    const resp = await fetch(`${BACKEND_ORIGIN}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password }),
    });
    const data = (await resp.json()) as { ok?: boolean; token?: string; user?: AuthUser; error?: string };
    if (data.ok && data.token) {
      setAuthToken(data.token);
      return { ok: true, user: data.user };
    }
    return { ok: false, error: data.error || 'Đăng nhập thất bại.' };
  } catch {
    return { ok: false, error: 'Không kết nối được Backend xác thực (:4000).' };
  }
}

export async function toggleAuthGate(enabled: boolean): Promise<{ ok: boolean; authGateEnabled?: boolean; error?: string }> {
  try {
    const resp = await fetch(`${BACKEND_ORIGIN}/api/auth/toggle-gate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
      body: JSON.stringify({ enabled }),
    });
    return (await resp.json()) as { ok: boolean; authGateEnabled?: boolean; error?: string };
  } catch {
    return { ok: false, error: 'Không kết nối được Backend.' };
  }
}
