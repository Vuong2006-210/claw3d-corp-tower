import crypto from 'crypto';
import fs from 'fs';
import { dataFilePath } from './dataDir.js';

const USERS_FILE = dataFilePath('claw3d_users.json');

const ROLE_MODULES = {
  chairman: ['SALES', 'CRM', 'MARKETING', 'FINANCE', 'HR', 'TECH', 'ZALO', 'SETTINGS'],
  finance: ['FINANCE', 'SALES', 'REPORTS'],
  sales: ['SALES', 'CRM', 'MARKETING'],
  tech: ['TECH', 'LABOPS'],
};

function hashPassword(password, salt = crypto.randomBytes(16).toString('hex')) {
  const hash = crypto.scryptSync(String(password), salt, 32).toString('hex');
  return `${salt}:${hash}`;
}

function verifyPassword(password, stored) {
  const [salt, expected] = String(stored || '').split(':');
  if (!salt || !expected) return false;
  const actual = crypto.scryptSync(String(password), salt, 32).toString('hex');
  return crypto.timingSafeEqual(Buffer.from(actual, 'hex'), Buffer.from(expected, 'hex'));
}

function getSigningSecret() {
  return (
    process.env.AUTH_JWT_SECRET ||
    process.env.ZALO_BOT_TOKEN ||
    'claw3d-corp-tower-hmac-secret-2026'
  ).trim();
}

function signToken(payload) {
  const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
  const body = Buffer.from(
    JSON.stringify({
      ...payload,
      iat: Math.floor(Date.now() / 1000),
      exp: Math.floor(Date.now() / 1000) + 7 * 24 * 3600,
    })
  ).toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSigningSecret())
    .update(`${header}.${body}`)
    .digest('base64url');
  return `${header}.${body}.${sig}`;
}

function verifyToken(token) {
  try {
    const parts = String(token || '').split('.');
    if (parts.length !== 3) return null;
    const [header, body, sig] = parts;
    const expectedSig = crypto
      .createHmac('sha256', getSigningSecret())
      .update(`${header}.${body}`)
      .digest('base64url');
    if (sig !== expectedSig) return null;
    const payload = JSON.parse(Buffer.from(body, 'base64url').toString('utf-8'));
    if (!payload?.exp || payload.exp < Math.floor(Date.now() / 1000)) return null;
    return payload;
  } catch {
    return null;
  }
}

function buildDefaultStore() {
  const adminPass = (process.env.ADMIN_PASSWORD || 'claw3d2026').trim();
  const isCloudProd = Boolean((process.env.PUBLIC_BASE_URL || '').trim().startsWith('https://'));
  return {
    // Auto-enforce strict login gate when deployed publicly via HTTPS; toggleable locally
    authGateEnabled: isCloudProd || process.env.AUTH_GATE_ENABLED === 'true',
    users: [
      {
        id: 'U-CHAIR',
        username: 'chairman',
        displayName: 'Chủ tịch (Ngọc Vương)',
        role: 'chairman',
        passwordHash: hashPassword(adminPass),
        active: true,
      },
      {
        id: 'U-FIN',
        username: 'finance',
        displayName: 'Kế toán trưởng (@CFO)',
        role: 'finance',
        passwordHash: hashPassword('finance2026'),
        active: true,
      },
      {
        id: 'U-SALES',
        username: 'sales',
        displayName: 'Trưởng phòng KD (@Sales)',
        role: 'sales',
        passwordHash: hashPassword('sales2026'),
        active: true,
      },
      {
        id: 'U-TECH',
        username: 'tech',
        displayName: 'Giám đốc Kỹ thuật (@CTO)',
        role: 'tech',
        passwordHash: hashPassword('tech2026'),
        active: true,
      },
    ],
  };
}

function loadUsersStore() {
  try {
    if (fs.existsSync(USERS_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(USERS_FILE, 'utf-8'));
      if (Array.isArray(parsed.users) && parsed.users.length > 0) {
        return {
          authGateEnabled: Boolean(parsed.authGateEnabled),
          users: parsed.users,
        };
      }
    }
  } catch {
    // fallback to default
  }
  const fresh = buildDefaultStore();
  try {
    fs.writeFileSync(USERS_FILE, JSON.stringify(fresh, null, 2), 'utf-8');
  } catch {
    // ignore
  }
  return fresh;
}

class AuthManager {
  constructor() {
    this.store = loadUsersStore();
  }

  _save() {
    try {
      fs.writeFileSync(USERS_FILE, JSON.stringify(this.store, null, 2), 'utf-8');
    } catch (err) {
      console.warn('[AuthManager] Failed saving claw3d_users.json:', err.message);
    }
  }

  extractToken(req) {
    const auth = String(req.headers['authorization'] || '').trim();
    if (auth.toLowerCase().startsWith('bearer ')) return auth.slice(7).trim();
    const headerTok = String(req.headers['x-claw-token'] || '').trim();
    if (headerTok) return headerTok;
    return '';
  }

  getUserFromRequest(req) {
    const tok = this.extractToken(req);
    if (!tok) return null;
    const payload = verifyToken(tok);
    if (!payload?.sub) return null;
    const user = this.store.users.find((u) => u.id === payload.sub && u.active);
    if (!user) return null;
    return this.toSafeUser(user);
  }

  toSafeUser(u) {
    return {
      id: u.id,
      username: u.username,
      displayName: u.displayName,
      role: u.role,
      allowedModules: ROLE_MODULES[u.role] || ROLE_MODULES.sales,
      active: u.active,
    };
  }

  getStatus(req) {
    const currentUser = this.getUserFromRequest(req);
    return {
      ok: true,
      authGateEnabled: this.store.authGateEnabled,
      authenticated: Boolean(currentUser),
      user: currentUser,
      roles: Object.keys(ROLE_MODULES),
      usersCount: this.store.users.length,
    };
  }

  login(username, password) {
    const cleanUser = String(username || '').trim().toLowerCase();
    const user = this.store.users.find((u) => u.username.toLowerCase() === cleanUser && u.active);
    if (!user || !verifyPassword(password, user.passwordHash)) {
      return { ok: false, error: 'Sai tên đăng nhập hoặc mật khẩu.' };
    }
    const safeUser = this.toSafeUser(user);
    const token = signToken({ sub: user.id, username: user.username, role: user.role });
    return { ok: true, token, user: safeUser };
  }

  setGateEnabled(enabled) {
    this.store.authGateEnabled = Boolean(enabled);
    this._save();
    return { ok: true, authGateEnabled: this.store.authGateEnabled };
  }

  listUsers() {
    return this.store.users.map((u) => this.toSafeUser(u));
  }

  upsertUser({ username, displayName, role, password, active = true }) {
    const clean = String(username || '').trim().toLowerCase().replace(/[^a-z0-9._-]/g, '');
    if (!clean) return { ok: false, error: 'Tên đăng nhập không hợp lệ.' };
    const safeRole = ROLE_MODULES[role] ? role : 'sales';
    const existing = this.store.users.find((u) => u.username === clean);
    if (existing) {
      if (displayName) existing.displayName = String(displayName).trim().slice(0, 48);
      existing.role = safeRole;
      existing.active = Boolean(active);
      if (password && String(password).length >= 4) {
        existing.passwordHash = hashPassword(password);
      }
      this._save();
      return { ok: true, user: this.toSafeUser(existing), users: this.listUsers() };
    }
    if (!password || String(password).length < 4) {
      return { ok: false, error: 'Mật khẩu mới cần tối thiểu 4 ký tự.' };
    }
    const created = {
      id: `U-${Date.now().toString().slice(-5)}`,
      username: clean,
      displayName: String(displayName || clean).trim().slice(0, 48),
      role: safeRole,
      passwordHash: hashPassword(password),
      active: Boolean(active),
    };
    this.store.users.push(created);
    this._save();
    return { ok: true, user: this.toSafeUser(created), users: this.listUsers() };
  }

  /**
   * Express middleware factory: enforces authentication + allowed roles when authGateEnabled is ON.
   */
  requireRole(...roles) {
    return (req, res, next) => {
      if (!this.store.authGateEnabled) return next();
      const user = this.getUserFromRequest(req);
      if (!user) {
        return res.status(401).json({ ok: false, error: 'Cần đăng nhập để thực hiện thao tác quản trị.' });
      }
      if (roles.length > 0 && !roles.includes(user.role)) {
        return res.status(403).json({
          ok: false,
          error: `Tài khoản "${user.displayName}" không có quyền thực hiện thao tác này.`,
        });
      }
      req.authUser = user;
      return next();
    };
  }
}

export const authManager = new AuthManager();
