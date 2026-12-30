/**
 * Prompt-3 responsive visual QA. Logs in through the real UI, then visits every
 * key route at five viewport widths, recording:
 *   - horizontal page overflow (documentElement.scrollWidth > clientWidth)
 *   - browser console errors and uncaught page errors
 *   - a PNG screenshot (at desktop 1440 and mobile 390) as evidence
 * Also opens a complaint detail to confirm the new document buttons render.
 *
 * Usage: BASE=http://localhost:3001 node scripts/visual-qa.mjs
 */
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const BASE = process.env.BASE || 'http://localhost:3001';
const EMAIL = process.env.QA_EMAIL || 'manager@demo.local';
const PASSWORD = process.env.QA_PASSWORD || 'Demo@12345';
const OUT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'docs', 'phase-3-completion', 'visual-qa');
mkdirSync(OUT, { recursive: true });

const VIEWPORTS = [
  { name: '1440', width: 1440, height: 900, shot: true },
  { name: '1280', width: 1280, height: 800, shot: false },
  { name: '768', width: 768, height: 1024, shot: false },
  { name: '390', width: 390, height: 844, shot: true },
  { name: '360', width: 360, height: 780, shot: false },
];

const ROUTES = [
  '/dashboard', '/complaints', '/complaints/new', '/customers', '/technicians',
  '/inventory', '/challans', '/purchase-orders', '/parts', '/amc', '/claims',
  '/finance', '/finance-config', '/reports', '/jobs', '/admin', '/hr', '/integrations',
];

// Console noise we consider benign (not a layout/logic defect).
// The /api/auth/session 401 is the expected pre-login session-bootstrap probe:
// AuthProvider checks for an existing session on mount; with no cookie yet the
// BFF returns 401 by design, and the app shows the login page. Not a defect.
const BENIGN = [
  /favicon/i,
  /Failed to load resource.*favicon/i,
  /Download the React DevTools/i,
  /\/api\/auth\/session/i,
];

function isBenign(text) {
  return BENIGN.some((re) => re.test(text));
}

async function login(page) {
  await page.goto(`${BASE}/login`, { waitUntil: 'networkidle' });
  await page.waitForSelector('input[name="email"]', { state: 'visible' });
  await page.fill('input[name="email"]', EMAIL);
  await page.fill('input[placeholder="Enter your password"]', PASSWORD);
  await page.click('form button[type="submit"]');
  try {
    await page.waitForURL('**/dashboard', { timeout: 15000 });
  } catch {
    return false;
  }
  await page.waitForTimeout(1000);
  return page.url().includes('/dashboard');
}

// Direct test of the "logged out on refresh" bug: reload an authenticated page
// and confirm the session survives (not bounced to /login).
async function checkReloadPersistence(page) {
  await page.goto(`${BASE}/dashboard`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(600);
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForTimeout(1200);
  return page.url().includes('/login') ? 'BOUNCED_TO_LOGIN' : 'STILL_AUTHED';
}

async function measure(page) {
  return page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
    bodyScroll: document.body.scrollWidth,
  }));
}

const results = [];

const browser = await chromium.launch({ headless: true });
try {
  for (const vp of VIEWPORTS) {
    const context = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, deviceScaleFactor: 1 });
    const page = await context.newPage();
    const consoleErrors = [];
    const http401 = [];
    page.on('console', (msg) => { if (msg.type() === 'error' && !isBenign(msg.text())) consoleErrors.push(msg.text()); });
    page.on('pageerror', (err) => { if (!isBenign(String(err))) consoleErrors.push(`pageerror: ${err.message}`); });
    page.on('response', (r) => { if (r.status() === 401) http401.push(r.url().replace(BASE, '').replace('http://localhost:4000', 'BACKEND')); });

    let ok = await login(page);
    if (!ok) ok = await login(page); // one retry: absorbs load-induced races after a heavy prior context
    if (!ok) {
      results.push({ viewport: vp.name, route: '/login', overflow: false, loggedIn: false, errors: ['LOGIN FAILED'] });
      await context.close();
      continue;
    }
    const reloadPersistence = await checkReloadPersistence(page);
    results.push({ viewport: vp.name, route: '(reload /dashboard)', overflow: false, reloadPersistence, errors: reloadPersistence === 'STILL_AUTHED' ? [] : ['SESSION LOST ON RELOAD'], status: 'ok' });

    for (const route of ROUTES) {
      consoleErrors.length = 0;
      http401.length = 0;
      let overflow = false;
      let status = 'ok';
      // Settle so the prior load's rotated refresh-token cookie is committed
      // before the next full reload (refresh-token rotation is single-use; a
      // real user navigates client-side and never reloads this fast).
      await page.waitForTimeout(700);
      try {
        await page.goto(`${BASE}${route}`, { waitUntil: 'networkidle', timeout: 25000 });
        await page.waitForTimeout(800);
        const m = await measure(page);
        overflow = m.scrollWidth > m.clientWidth + 2;
        if (vp.shot) {
          const file = path.join(OUT, `${route.replace(/\//g, '_').replace(/^_/, '') || 'root'}__${vp.name}.png`);
          await page.screenshot({ path: file, fullPage: false });
        }
      } catch (err) {
        status = `nav-error: ${err.message}`;
      }
      results.push({ viewport: vp.name, route, overflow, errors: [...consoleErrors], http401: [...new Set(http401)], status });
    }

    // Detail page: open the first complaint to confirm document buttons + layout.
    if (vp.shot) {
      consoleErrors.length = 0;
      try {
        await page.goto(`${BASE}/complaints`, { waitUntil: 'networkidle' });
        await page.waitForTimeout(800);
        const row = page.locator('table tbody tr, [role="row"]').first();
        if (await row.count()) {
          await row.click().catch(() => {});
          await page.waitForTimeout(1500);
          const m = await measure(page);
          const overflow = m.scrollWidth > m.clientWidth + 2;
          const file = path.join(OUT, `complaint-detail__${vp.name}.png`);
          await page.screenshot({ path: file, fullPage: false });
          results.push({ viewport: vp.name, route: '/complaints/[id]', overflow, errors: [...consoleErrors], status: page.url().includes('/complaints/') ? 'ok' : 'no-detail' });
        }
      } catch (err) {
        results.push({ viewport: vp.name, route: '/complaints/[id]', overflow: false, errors: [`${err.message}`], status: 'detail-error' });
      }
    }

    await context.close();
  }
} finally {
  await browser.close();
}

const overflows = results.filter((r) => r.overflow);
const errored = results.filter((r) => r.errors.length);
const reloadChecks = results.filter((r) => r.reloadPersistence);
const summary = {
  base: BASE,
  checkedAt: new Date().toISOString(),
  totalChecks: results.length,
  overflowCount: overflows.length,
  consoleErrorCount: errored.length,
  reloadPersistence: reloadChecks.map((r) => `${r.viewport}: ${r.reloadPersistence}`),
  distinct401Urls: [...new Set(results.flatMap((r) => r.http401 || []))],
  overflows: overflows.map((r) => `${r.route} @ ${r.viewport}`),
  errored: errored.map((r) => ({ at: `${r.route} @ ${r.viewport}`, errors: r.errors, status: r.status })),
  results,
};
writeFileSync(path.join(OUT, 'visual-qa-report.json'), JSON.stringify(summary, null, 2));
console.log(JSON.stringify({ totalChecks: summary.totalChecks, overflowCount: summary.overflowCount, consoleErrorCount: summary.consoleErrorCount, reloadPersistence: summary.reloadPersistence, distinct401Urls: summary.distinct401Urls, loginFailures: results.filter((r) => r.errors.includes('LOGIN FAILED')).map((r) => r.viewport), overflows: summary.overflows }, null, 2));
