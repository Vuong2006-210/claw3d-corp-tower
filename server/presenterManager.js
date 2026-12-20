import fs from 'fs';
import path from 'path';
import { dataFilePath, resolveDataDir } from './dataDir.js';

const PRESENTERS_DIR = path.join(resolveDataDir(), 'presenters');
const PRESENTERS_INDEX_FILE = dataFilePath('claw3d_presenters.json');

if (!fs.existsSync(PRESENTERS_DIR)) {
  try {
    fs.mkdirSync(PRESENTERS_DIR, { recursive: true });
  } catch {
    // ignore
  }
}

function loadIndex() {
  try {
    if (fs.existsSync(PRESENTERS_INDEX_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(PRESENTERS_INDEX_FILE, 'utf-8'));
      if (Array.isArray(parsed)) {
        return parsed.filter((p) => p?.id && p?.fileName && fs.existsSync(path.join(PRESENTERS_DIR, p.fileName)));
      }
    }
  } catch {
    // ignore
  }
  return [];
}

function saveIndex(list) {
  try {
    fs.writeFileSync(PRESENTERS_INDEX_FILE, JSON.stringify(list.slice(0, 24), null, 2), 'utf-8');
  } catch (err) {
    console.warn('[PresenterManager] Failed saving presenters index:', err.message);
  }
}

export function getPresentersDir() {
  return PRESENTERS_DIR;
}

export function listPresenters(baseUrl = '') {
  const cleanBase = String(baseUrl || '').replace(/\/+$/, '');
  return loadIndex().map((p) => ({
    ...p,
    imageUrl: `${cleanBase}/api/ai-video/presenter-file/${encodeURIComponent(p.fileName)}`,
  }));
}

export function getPresenterById(id) {
  if (!id) return null;
  const found = loadIndex().find((p) => p.id === id);
  if (!found) return null;
  const filePath = path.join(PRESENTERS_DIR, found.fileName);
  if (!fs.existsSync(filePath)) return null;
  return { ...found, filePath };
}

export function savePresenterUpload({ name, roleTitle, gender = 'female', dataUrl, baseUrl = '' }) {
  const raw = String(dataUrl || '');
  const match = raw.match(/^data:image\/(png|jpeg|jpg|webp);base64,(.+)$/i);
  if (!match) {
    throw new Error('Ảnh người đại diện không hợp lệ (hỗ trợ PNG, JPG, WEBP).');
  }
  const ext = match[1].toLowerCase() === 'jpeg' ? 'jpg' : match[1].toLowerCase();
  const buf = Buffer.from(match[2], 'base64');
  if (buf.length < 512) {
    throw new Error('Dung lượng ảnh quá nhỏ, vui lòng chọn ảnh rõ nét hơn.');
  }
  if (buf.length > 15 * 1024 * 1024) {
    throw new Error('Ảnh vượt quá 15MB, vui lòng chọn ảnh nhẹ hơn.');
  }

  const id = `mc_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  const fileName = `${id}.${ext}`;
  const filePath = path.join(PRESENTERS_DIR, fileName);
  fs.writeFileSync(filePath, buf);

  const safeGender = gender === 'male' ? 'male' : 'female';
  const entry = {
    id,
    name: String(name || 'MC Đại Diện').trim().slice(0, 48),
    roleTitle: String(roleTitle || 'Đại diện CLAW3D').trim().slice(0, 56),
    gender: safeGender,
    voice: safeGender === 'male' ? 'vi-VN-NamMinhNeural' : 'vi-VN-HoaiMyNeural',
    fileName,
    sizeBytes: buf.length,
    createdAt: new Date().toISOString(),
  };

  const list = [entry, ...loadIndex()].slice(0, 24);
  saveIndex(list);

  const cleanBase = String(baseUrl || '').replace(/\/+$/, '');
  return {
    ...entry,
    filePath,
    imageUrl: `${cleanBase}/api/ai-video/presenter-file/${encodeURIComponent(fileName)}`,
  };
}

export function deletePresenterById(id) {
  const existing = loadIndex();
  const target = existing.find((p) => p.id === id);
  if (!target) return false;
  try {
    const full = path.join(PRESENTERS_DIR, target.fileName);
    if (fs.existsSync(full)) fs.unlinkSync(full);
  } catch {
    // ignore
  }
  saveIndex(existing.filter((p) => p.id !== id));
  return true;
}

export function readImageAsGeminiInlineData(filePath) {
  try {
    if (!filePath || !fs.existsSync(filePath)) return null;
    const stat = fs.statSync(filePath);
    if (stat.size > 4 * 1024 * 1024) return null; // keep payload light for fast Gemini Vision
    const ext = path.extname(filePath).toLowerCase();
    const mimeType =
      ext === '.png' ? 'image/png' : ext === '.webp' ? 'image/webp' : 'image/jpeg';
    return {
      inlineData: {
        mimeType,
        data: fs.readFileSync(filePath).toString('base64'),
      },
    };
  } catch {
    return null;
  }
}
