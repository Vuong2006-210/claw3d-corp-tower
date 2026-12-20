import { spawn } from 'child_process';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PUBLIC_PORT = String(process.env.PORT || '4000');
const OFFICE_3D_PORT = String(process.env.OFFICE_3D_PORT || '3001');
const OFFICE_3D_ORIGIN = `http://127.0.0.1:${OFFICE_3D_PORT}`;

let shuttingDown = false;
let engineProc = null;
let gatewayProc = null;

function start3DEngine() {
  if (shuttingDown) return;
  console.log(`[CLAW3D Unified] Starting 3D Simulation & Multiplayer Server on internal :${OFFICE_3D_PORT}...`);
  engineProc = spawn(process.execPath, ['--import', 'tsx', path.join(__dirname, 'index.ts')], {
    cwd: path.resolve(__dirname, '..'),
    stdio: 'inherit',
    env: {
      ...process.env,
      PORT: OFFICE_3D_PORT,
    },
  });

  engineProc.on('exit', (code, signal) => {
    engineProc = null;
    if (shuttingDown) return;
    console.warn(`[CLAW3D Unified] 3D Engine exited (code=${code}, signal=${signal}). Restarting in 2s...`);
    setTimeout(start3DEngine, 2000);
  });
}

function startGateway() {
  if (shuttingDown) return;
  console.log(`[CLAW3D Unified] Starting Core Gateway, Business OS & Bot Thảo Nhyw on :${PUBLIC_PORT}...`);
  gatewayProc = spawn(process.execPath, [path.join(__dirname, 'index.js')], {
    cwd: path.resolve(__dirname, '..'),
    stdio: 'inherit',
    env: {
      ...process.env,
      PORT: PUBLIC_PORT,
      OFFICE_3D_ORIGIN,
    },
  });

  gatewayProc.on('exit', (code, signal) => {
    gatewayProc = null;
    if (shuttingDown) return;
    console.error(`[CLAW3D Unified] Core Gateway exited (code=${code}, signal=${signal}). Exiting container.`);
    shutdown(code || 1);
  });
}

function shutdown(exitCode = 0) {
  if (shuttingDown) return;
  shuttingDown = true;
  if (engineProc) {
    try {
      engineProc.kill('SIGTERM');
    } catch {
      // ignore
    }
  }
  if (gatewayProc) {
    try {
      gatewayProc.kill('SIGTERM');
    } catch {
      // ignore
    }
  }
  setTimeout(() => process.exit(exitCode), 500);
}

process.on('SIGTERM', () => shutdown(0));
process.on('SIGINT', () => shutdown(0));

start3DEngine();
// Give 3D engine a short head start before opening public gateway
setTimeout(startGateway, 900);
