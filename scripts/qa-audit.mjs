import fs from 'fs';
import path from 'path';

const SCREENSHOT_DIR = path.resolve('.agent/qa-screenshots');
fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });

const FRONTEND_CANDIDATES = ['http://localhost:5173', 'http://localhost:5174'];
const BACKEND_URL = process.env.VITE_BACKEND_URL || 'http://localhost:4000';

async function checkHttp(url) {
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(4000) });
    return res.status;
  } catch {
    return 0;
  }
}

async function run() {
  let frontendUrl = null;
  for (const u of FRONTEND_CANDIDATES) {
    if ((await checkHttp(u)) === 200) {
      frontendUrl = u;
      break;
    }
  }
  const backendStatus = await checkHttp(`${BACKEND_URL}/api/ops/status`);
  const capStatus = await checkHttp(`${BACKEND_URL}/api/ai-video/capabilities`);

  if (!frontendUrl) {
    console.error('[QA Audit] Frontend chưa chạy ở cổng 5173/5174. Hãy chạy `npm run dev:all` trước.');
    process.exit(1);
  }

  let playwright;
  try {
    playwright = await import('playwright');
  } catch {
    console.log(
      JSON.stringify(
        {
          ok: true,
          mode: 'http-only',
          note: 'Playwright chưa được cài trong node_modules (chạy `npm i -D playwright && npx playwright install chromium` để bật chụp ảnh Headless Chrome).',
          frontendUrl,
          backendStatus,
          capStatus,
        },
        null,
        2
      )
    );
    return;
  }

  const consoleErrors = [];
  const pageErrors = [];
  const failedRequests = [];
  const tabReports = [];

  const browser = await playwright.chromium.launch({
    headless: true,
    args: ['--use-gl=angle', '--enable-webgl'],
  });

  try {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await context.newPage();

    page.on('console', (msg) => {
      const type = msg.type();
      const text = msg.text();
      if (type === 'error' || (type === 'warning' && /webgl|three|maximum update depth|context lost/i.test(text))) {
        consoleErrors.push({ type, text });
      }
    });
    page.on('pageerror', (err) => pageErrors.push(err.message));
    page.on('response', (res) => {
      if (res.status() >= 400) {
        failedRequests.push({ status: res.status(), url: res.url(), method: res.request().method() });
      }
    });

    const t0 = Date.now();
    await page.goto(frontendUrl, { waitUntil: 'domcontentloaded', timeout: 25000 });
    await page.waitForTimeout(1800);
    const loadMs = Date.now() - t0;

    const homeOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth
    );
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '01-home-3d.png') });

    // Open Quản trị OS and cycle all 6 tabs
    const osBtn = page.getByRole('button', { name: /Quản trị OS/i }).first();
    if (await osBtn.isVisible()) {
      await osBtn.click();
      await page.waitForTimeout(700);
      const tabNames = [
        '1. Bán Hàng & Kho',
        '2. Khách Hàng CRM',
        '3. Marketing & AI',
        '4. Tiền & Báo Cáo',
        '5. Nhân Sự & Việc',
        '6. Kĩ Thuật',
      ];
      for (let i = 0; i < tabNames.length; i++) {
        const btn = page.getByRole('button', { name: new RegExp(tabNames[i], 'i') }).first();
        if (await btn.isVisible()) {
          await btn.click();
          await page.waitForTimeout(600);
          const overflow = await page.evaluate(
            () => document.documentElement.scrollWidth > document.documentElement.clientWidth
          );
          await page.screenshot({ path: path.join(SCREENSHOT_DIR, `03-tab-${i + 1}.png`) });
          tabReports.push({ tab: tabNames[i], visible: true, overflow });
        } else {
          tabReports.push({ tab: tabNames[i], visible: false, overflow: false });
        }
      }
    }

    console.log(
      JSON.stringify(
        {
          ok: consoleErrors.length === 0 && pageErrors.length === 0 && failedRequests.length === 0,
          mode: 'playwright-headless',
          frontendUrl,
          backendStatus,
          capStatus,
          loadMs,
          homeOverflow,
          tabReports,
          consoleErrors,
          pageErrors,
          failedRequests,
          screenshotDir: SCREENSHOT_DIR,
        },
        null,
        2
      )
    );
  } finally {
    await browser.close();
  }
}

run().catch((err) => {
  console.error('[QA Audit] Fatal:', err.message);
  process.exit(1);
});
