import fs from 'fs';
import path from 'path';
import { chromium } from 'playwright-core';

const FRONTEND = 'http://localhost:5173';
const OUT_DIR = process.argv[2] || path.resolve('.agent/qa-screenshots/deck');
fs.mkdirSync(OUT_DIR, { recursive: true });

async function launchBrowser() {
  const args = [
    '--enable-webgl',
    '--ignore-gpu-blocklist',
    '--use-gl=angle',
    '--disable-blink-features=AutomationControlled',
  ];
  for (const channel of ['msedge', 'chrome']) {
    try {
      const b = await chromium.launch({ headless: true, channel, args });
      console.log(`[Capture] Launched browser via channel=${channel}`);
      return b;
    } catch (err) {
      console.warn(`[Capture] Channel ${channel} unavailable:`, err.message?.split('\n')[0]);
    }
  }
  throw new Error('Không tìm thấy Chrome hoặc Edge trên máy để chụp ảnh.');
}

async function waitQuiet(page, ms = 1800) {
  await page.waitForTimeout(ms);
}

async function dismissAuthIfPresent(page) {
  const loginBtn = page.locator('button:has-text("Đăng nhập")').first();
  if (await loginBtn.isVisible({ timeout: 800 }).catch(() => false)) {
    const inputs = page.locator('input');
    if ((await inputs.count()) >= 2) {
      await inputs.nth(0).fill('chairman');
      await inputs.nth(1).fill('claw3d2026');
      await loginBtn.click();
      await waitQuiet(page, 1800);
    }
  }
}

async function main() {
  const browser = await launchBrowser();
  try {
    const context = await browser.newContext({
      viewport: { width: 1440, height: 810 },
      deviceScaleFactor: 1.5,
    });
    const page = await context.newPage();

    console.log('[Capture] 1. Loading 3D Overview...');
    await page.goto(FRONTEND, { waitUntil: 'domcontentloaded', timeout: 30000 });
    await waitQuiet(page, 4500);
    await dismissAuthIfPresent(page);
    await waitQuiet(page, 1500);
    await page.screenshot({ path: path.join(OUT_DIR, '01_tower_3d_overview.png') });
    console.log('[Capture] Saved 01_tower_3d_overview.png');

    // 2. Fly to Floor 1 (T1) for interior 3D office shot
    console.log('[Capture] 2. Switching to T1 interior...');
    const t1Btn = page.locator('button:has-text("T1")').first();
    if (await t1Btn.isVisible().catch(() => false)) {
      await t1Btn.click();
      await waitQuiet(page, 2600);
    }
    await page.screenshot({ path: path.join(OUT_DIR, '02_floor1_meeting_3d.png') });
    console.log('[Capture] Saved 02_floor1_meeting_3d.png');

    // 3. Open Main-Screen AI Brain HUD (Hỏi AI · Sai việc thật · Họp Mic 3D)
    console.log('[Capture] 3. Opening AI Brain HUD...');
    const aiBtn = page.locator('button[title*="Trí tuệ AI"]').first();
    if (await aiBtn.isVisible().catch(() => false)) {
      await aiBtn.click();
      await waitQuiet(page, 1200);
      const toolsTab = page.locator('button:has-text("Sai việc thật")').first();
      if (await toolsTab.isVisible().catch(() => false)) {
        await toolsTab.click();
        await waitQuiet(page, 700);
      }
    }
    await page.screenshot({ path: path.join(OUT_DIR, '03_ai_brain_hud.png') });
    console.log('[Capture] Saved 03_ai_brain_hud.png');

    // 4. Open Business OS -> Tab 1 POS & Warehouse
    console.log('[Capture] 4. Opening Business OS Tab 1...');
    const osBtn = page.locator('button:has-text("Quản trị OS")').first();
    await osBtn.click();
    await waitQuiet(page, 1600);
    await page.screenshot({ path: path.join(OUT_DIR, '04_pos_sales_os.png') });
    console.log('[Capture] Saved 04_pos_sales_os.png');

    // 5. Switch to Tab 3 Marketing & AI Video Studio Pro
    console.log('[Capture] 5. Switching to Tab 3 Marketing & AI Video Studio...');
    const tab3 = page.locator('button:has-text("3. Marketing & AI")').first();
    await tab3.click();
    await waitQuiet(page, 1800);
    await page.screenshot({ path: path.join(OUT_DIR, '05_ai_video_studio.png') });
    console.log('[Capture] Saved 05_ai_video_studio.png');

    // 6. Switch to Tab 7 Tri Thức & Tự Động -> RAG Knowledge Brain
    console.log('[Capture] 6. Switching to Tab 7 RAG Knowledge Brain...');
    const tab7 = page.locator('button:has-text("7. Tri Thức & Tự Động")').first();
    await tab7.click();
    await waitQuiet(page, 1800);
    await page.screenshot({ path: path.join(OUT_DIR, '06_knowledge_rag.png') });
    console.log('[Capture] Saved 06_knowledge_rag.png');

    // 7. Sub-tab AI Workflow Engine (n8n-style)
    console.log('[Capture] 7. Switching to AI Workflow Engine...');
    const wfBtn = page.locator('button:has-text("Dây Chuyền Tự Động Hóa AI")').first();
    if (await wfBtn.isVisible().catch(() => false)) {
      await wfBtn.click();
      await waitQuiet(page, 1400);
    }
    await page.screenshot({ path: path.join(OUT_DIR, '07_workflow_engine.png') });
    console.log('[Capture] Saved 07_workflow_engine.png');

    // 8. Public /shop + Floating AI Sales Consultant Chatbot
    console.log('[Capture] 8. Capturing /shop + AI Consultant...');
    await page.goto(`${FRONTEND}/shop`, { waitUntil: 'domcontentloaded', timeout: 30000 });
    await waitQuiet(page, 2200);
    const chatBtn = page.locator('button:has-text("AI Tư vấn 24/7")').first();
    if (await chatBtn.isVisible().catch(() => false)) {
      await chatBtn.click();
      await waitQuiet(page, 900);
    }
    await page.screenshot({ path: path.join(OUT_DIR, '08_public_shop_ai.png') });
    console.log('[Capture] Saved 08_public_shop_ai.png');

    // 9. Mobile Executive PWA (/mobile) in sleek phone aspect ratio
    console.log('[Capture] 9. Capturing /mobile Executive PWA...');
    const mobileCtx = await browser.newContext({
      viewport: { width: 430, height: 820 },
      deviceScaleFactor: 2,
    });
    const mPage = await mobileCtx.newPage();
    await mPage.goto(`${FRONTEND}/mobile`, { waitUntil: 'domcontentloaded', timeout: 30000 });
    await waitQuiet(mPage, 2200);
    await dismissAuthIfPresent(mPage);
    await waitQuiet(mPage, 1000);
    await mPage.screenshot({ path: path.join(OUT_DIR, '09_mobile_pwa.png') });
    console.log('[Capture] Saved 09_mobile_pwa.png');
    await mobileCtx.close();

    console.log('[Capture] ALL 9 SCREENSHOTS CAPTURED SUCCESSFULLY!');
  } finally {
    await browser.close();
  }
}

main().catch((err) => {
  console.error('[Capture] FAILED:', err);
  process.exit(1);
});
