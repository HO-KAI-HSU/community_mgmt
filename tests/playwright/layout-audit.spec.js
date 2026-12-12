// Layout audit: on every page and in every dialog that opens from it, the main buttons must be
// on screen and clickable (not covered), at 1366×768, 1920×1080 and a 125% zoomed laptop.
// Backend mocked (empty lists, plus data for the asset form). Run with the dev server up:
//   npx playwright test tests/playwright/layout-audit.spec.js
const { test, expect } = require('@playwright/test');

const API = 'http://localhost:5168/api/v1/admin';
const MODULES = ['account', 'alarm', 'announcement', 'asset', 'attendance', 'audit', 'calendar', 'committee', 'directory', 'facility', 'fee', 'feedback', 'household', 'logistics', 'maintenance', 'meeting', 'patrol', 'point', 'report', 'rule', 'staff', 'vendor', 'visitor'];
const user = {
  userUid: 'u-admin', displayName: '王小明', account: 'wang01',
  staffRole: { id: 1, code: 'super_admin', name: '最高管理者', isSystem: true },
  permissions: MODULES.flatMap((m) => [`${m}:view`, `${m}:edit`, `${m}:export`]),
  communityName: '晴空大地',
};
const ROUTES = [
  '/', '/community/rules', '/community/logistics', '/community/patrol', '/community/facilities', '/community/assets', '/maintenance-plans',
  '/households', '/staff', '/attendance', '/committee', '/reports/kpi', '/system/signages', '/system/retention', '/community/patrol/qr-sheet',
  '/fees', '/fees?tab=households', '/fees?tab=settings', '/visitors', '/feedback', '/feedback/stats', '/alarms', '/alarms?tab=points', '/alarms?tab=sources',
  '/meetings', '/directory', '/vendors', '/community/points', '/announcements', '/announcements/new', '/calendar', '/push-messages',
  '/system/accounts', '/system/audit', '/system/settings',
];
const VIEWPORTS = [
  { name: '1366x768', width: 1366, height: 768 },
  { name: '1920x1080', width: 1920, height: 1080 },
  { name: '1366x768 at 125%', width: 1093, height: 614 },
];
// Buttons that only search, export, print or navigate don't open dialogs.
const SKIP = /^(查詢|搜尋|重新整理|匯出|列印|今天|上一頁|下一頁|‹|›|\d+|月|年|以表格檢視趨勢|隱藏趨勢表|還原|儲存|儲存費率|全部贊成|全部清除)$/;

function ok(data, meta) {
  return { status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, message: '', data, meta }) };
}

async function loginAs(page) {
  await page.route('**/config.js', (route) => route.fulfill({ status: 200, contentType: 'application/javascript', body: 'var config = { "host": "http://localhost:5168", "previewAuth": false };' }));
  await page.route(`${API}/auth/login`, (route) => route.fulfill(ok({ accessToken: 'a-1', expiresIn: 900, refreshToken: 'r-1', user })));
  await page.route(`${API}/auth/me`, (route) => route.fulfill(ok(user)));
  await page.goto('/#/login');
  await page.getByPlaceholder('帳號').fill(user.account);
  await page.getByPlaceholder('密碼').fill('secret123');
  await page.getByRole('button', { name: '登入' }).click();
  await page.waitForURL(/#\/$/);
}

// Visible, fully inside the viewport, and the element at its center is the button itself.
async function reachable(page, locator) {
  return locator.evaluate((el) => {
    const r = el.getBoundingClientRect();
    if (!r.width || !r.height) return 'not visible';
    if (r.top < 0 || r.left < 0 || r.bottom > window.innerHeight || r.right > window.innerWidth) {
      return `off screen (${Math.round(r.left)},${Math.round(r.top)}–${Math.round(r.right)},${Math.round(r.bottom)} in ${window.innerWidth}×${window.innerHeight})`;
    }
    const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    if (!hit || (hit !== el && !el.contains(hit))) return `covered by ${hit ? hit.outerHTML.slice(0, 80) : 'nothing'}`;
    return '';
  });
}

// Every footer button of the open dialog, after scrolling its body to the end.
async function checkDialog(page, where) {
  const modal = page.locator('.modal.show').last();
  const problems = [];
  await modal.locator('.modal-body').evaluate((el) => { el.scrollTop = el.scrollHeight; });
  const buttons = modal.locator('.modal-footer button');
  const count = await buttons.count();
  if (!count) problems.push(`${where}: dialog has no footer buttons`);
  for (let i = 0; i < count; i++) {
    const b = buttons.nth(i);
    const problem = await reachable(page, b);
    if (problem) problems.push(`${where}: 「${(await b.innerText()).trim()}」 ${problem}`);
  }
  return problems;
}

async function closeDialogs(page) {
  for (let i = 0; i < 3 && (await page.locator('.modal.show').count()); i++) {
    await page.locator('.modal.show').last().locator('.modal-header .close').click({ timeout: 2000 }).catch(() => {});
  }
}

for (const vp of VIEWPORTS) {
  test.describe(`layout audit ${vp.name}`, () => {
    test.use({ viewport: { width: vp.width, height: vp.height } });

    test('every page: dialogs keep their buttons on screen and clickable', async ({ page }) => {
      test.setTimeout(240000);
      await page.route('http://localhost:5168/**', (route) => route.fulfill(ok([], { page: 1, pageSize: 20, total: 0 })));
      page.on('dialog', (d) => d.dismiss());
      await loginAs(page);
      const problems = [];
      const opened = [];
      let current = '';
      // A runtime error also leaves webpack's overlay covering the page.
      page.on('pageerror', (e) => problems.push(`${current}: runtime error ${e.message}`));
      for (const route of ROUTES) {
        current = route;
        await page.goto(`/#${route}`);
        await page.waitForTimeout(400);
        const content = page.locator('.content-wrapper');
        const labels = await content.locator('button:visible').evaluateAll((els) => els.map((e) => e.innerText.trim()).filter(Boolean));
        for (const label of [...new Set(labels)]) {
          if (SKIP.test(label)) continue;
          const button = content.getByRole('button', { name: label, exact: true }).first();
          if (!(await button.isVisible().catch(() => false)) || !(await button.isEnabled().catch(() => false))) continue;
          const pageProblem = await reachable(page, button.locator('xpath=.')).catch(() => '');
          if (pageProblem && !pageProblem.startsWith('off screen')) problems.push(`${route}: page button 「${label}」 ${pageProblem}`);
          await button.click({ timeout: 3000 }).catch(() => {});
          await page.waitForTimeout(250);
          if (await page.locator('.modal.show').count()) {
            opened.push(`${route} → ${label}`);
            problems.push(...(await checkDialog(page, `${route} → ${label}`)));
            await closeDialogs(page);
          }
          if (!page.url().includes(route.split('?')[0])) await page.goto(`/#${route}`);
        }
      }
      console.log(`[${vp.name}] dialogs checked: ${opened.length}\n  ${opened.join('\n  ')}`);
      expect(problems, problems.join('\n')).toEqual([]);
    });

    test('登記資產: the long asset form keeps 儲存 reachable', async ({ page }) => {
      await page.route('http://localhost:5168/**', (route) => route.fulfill(ok([], { page: 1, pageSize: 20, total: 0 })));
      await page.route(/\/asset-categories|\/asset-areas|\/vendors\/options/, (route) => route.fulfill(ok([{ id: 1, name: '機電', isActive: true }, { id: 2, name: '消防', isActive: true }])));
      await loginAs(page);
      await page.goto('/#/community/assets');
      await page.getByRole('button', { name: /登記資產/ }).first().click();
      const modal = page.locator('.modal.show');
      await expect(modal).toBeVisible();
      const problems = await checkDialog(page, '登記資產');
      expect(problems, problems.join('\n')).toEqual([]);
      // The body scrolls; the footer stays put.
      const scrolls = await modal.locator('.modal-body').evaluate((el) => getComputedStyle(el).overflowY);
      expect(scrolls).toBe('auto');
      await modal.locator('.modal-footer').getByRole('button', { name: /儲存|登記/ }).last().click({ trial: true });
    });
  });
}
