import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export function resolveDataDir() {
  const custom = (process.env.DATA_DIR || '').trim();
  const dir = custom ? path.resolve(custom) : __dirname;
  try {
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    return dir;
  } catch (err) {
    console.warn(`[DataDir] Cannot create ${dir}, falling back to ${__dirname}:`, err.message);
    return __dirname;
  }
}

export function dataFilePath(fileName) {
  const dir = resolveDataDir();
  const target = path.join(dir, fileName);
  if (dir !== __dirname && !fs.existsSync(target)) {
    const legacy = path.join(__dirname, fileName);
    if (fs.existsSync(legacy)) {
      try {
        fs.copyFileSync(legacy, target);
        console.log(`[DataDir] Seeded ${fileName} -> ${target}`);
      } catch {
        // ignore seed failure
      }
    }
  }
  return target;
}
