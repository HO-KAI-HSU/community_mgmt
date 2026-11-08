// Maintenance plans and vendor contracts/licenses (stage B-2, spec 09), backend mocked.
// Needs the dev server (npm run serve). Run: npx playwright test tests/playwright/maintenance.spec.js
const { test, expect } = require('@playwright/test');

const API = 'http://localhost:5168/api/v1/admin';
const user = {
  userUid: 'u-admin', displayName: '王小明', account: 'wang01',
  staffRole: { id: 1, code: 'super_admin', name: '最高管理者', isSystem: true },
  permissions: ['maintenance:view', 'maintenance:edit', 'maintenance:export', 'vendor:view', 'vendor:edit', 'asset:view'],
  communityName: '晴空大地',
};
const PDF = Buffer.from('%PDF-1.4\n%%EOF\n');

function ok(data, meta) {
  return { status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, message: '', data, meta }) };
}

function plan(extra = {}) {
  return {
    planUid: 'p-1', name: '2026 電梯保養', vendor: { vendorUid: 'v-1', name: '永大機電' }, startDate: '2026-01-01', endDate: '2026-12-31',
    estimatedCost: 240000, status: 'active', statusName: '進行中', itemCount: 1, expectedCount: 12, doneCount: 10, overdueCount: 1,
    nextDueDate: '2026-11-01', hasReportCode: false, note: null,
    items: [{
      id: 11, asset: { assetUid: 'a-1', assetNo: 'E-0001', name: '1 號電梯' }, assetCategory: null, title: '1 號電梯', categoryName: '機器設備',
      period: 'month', periodName: '每月', frequency: 1, expectedCount: 12, doneCount: 10, overdueCount: 1, nextDueDate: '2026-11-01', lastPerformedOn: '2026-10-01',
    }],
    ...extra,
  };
}

async function loginAs(page, redirect) {
  await page.route('**/config.js', (route) => route.fulfill({ status: 200, contentType: 'application/javascript', body: 'var config = { "host": "http://localhost:5168", "previewAuth": false };' }));
  await page.route(`${API}/auth/login`, (route) => route.fulfill(ok({ accessToken: 'a-1', expiresIn: 900, refreshToken: 'r-1', user })));
  await page.route(`${API}/auth/me`, (route) => route.fulfill(ok(user)));
  await page.route(`${API}/vendors/options`, (route) => route.fulfill(ok([{ vendorUid: 'v-1', name: '永大機電' }])));
  await page.route(`${API}/asset-categories`, (route) => route.fulfill(ok([{ id: 3, name: '機器設備', sort: 1, isActive: true, assetCount: 1 }])));
  await page.goto(`/#/login?redirect=${redirect}`);
  await page.getByPlaceholder('帳號').fill(user.account);
  await page.getByPlaceholder('密碼').fill('secret123');
  await page.getByRole('button', { name: '登入' }).click();
}

test.describe('maintenance and vendor documents', () => {
  test.beforeEach(async ({ page }) => {
    await page.route('http://localhost:5168/**', (route) => route.fulfill(ok([], { page: 1, pageSize: 20, total: 0 })));
  });

  test('plan list: create a plan and open its detail', async ({ page }) => {
    let created = null;
    await page.route(/\/api\/v1\/admin\/maintenance-plans\?/, (route) => route.fulfill(ok([plan()], { page: 1, pageSize: 20, total: 1 })));
    await page.route(`${API}/maintenance-plans`, (route) => {
      created = route.request().postDataJSON();
      return route.fulfill(ok(plan({ planUid: 'p-2', name: created.name, items: [] })));
    });
    await page.route(`${API}/maintenance-plans/p-2`, (route) => route.fulfill(ok(plan({ planUid: 'p-2', name: '2027 消防檢修', items: [] }))));
    await loginAs(page, '/maintenance-plans');

    await expect(page.locator('tr', { hasText: '2026 電梯保養' })).toContainText('12 / 10');
    await expect(page.locator('tr', { hasText: '2026 電梯保養' })).toContainText('逾期 1');
    await page.getByRole('button', { name: '+ 新增計畫' }).click();
    const m = page.locator('.modal.show');
    await m.getByLabel('計畫名稱').fill('2027 消防檢修');
    await m.getByLabel('廠商').selectOption('v-1');
    await m.getByLabel('開始日').fill('2027-01-01');
    await m.getByLabel('結束日').fill('2026-12-31');
    await m.getByRole('button', { name: '儲存' }).click();
    await expect(m.getByText('結束日不可早於開始日')).toBeVisible();
    await m.getByLabel('結束日').fill('2027-12-31');
    await m.getByRole('button', { name: '儲存' }).click();
    await expect(page).toHaveURL(/#\/maintenance-plans\/p-2$/);
    expect(created).toEqual({ name: '2027 消防檢修', vendorUid: 'v-1', startDate: '2027-01-01', endDate: '2027-12-31', estimatedCost: null, note: null });
  });

  test('plan detail: add category item, record with validation, QR code shown once', async ({ page }) => {
    let items = null;
    let recordBody = null;
    await page.route(`${API}/maintenance-plans/p-1`, (route) => route.fulfill(ok(plan())));
    await page.route(`${API}/maintenance-plans/p-1/items`, (route) => {
      items = route.request().postDataJSON();
      return route.fulfill(ok(plan()));
    });
    await page.route(`${API}/maintenance-records`, (route) => {
      recordBody = route.request().postDataJSON();
      return route.fulfill(ok({ id: 1 }));
    });
    await page.route(`${API}/maintenance-plans/p-1/report-code`, (route) =>
      route.fulfill(ok({ code: 'mr_abc', reportUrl: 'http://localhost:5173/m/mr_abc', validUntil: '2026-12-31' })));
    await loginAs(page, '/maintenance-plans/p-1');

    await expect(page.locator('tr', { hasText: '1 號電梯' })).toContainText('每月 1 次');
    await page.getByRole('button', { name: '+ 加入項目' }).click();
    const am = page.locator('.modal.show');
    await am.locator('label[for="ia-mode-category"]').click();
    await am.locator('#ia-cat').selectOption('3');
    await am.getByRole('button', { name: '加入' }).click();
    await expect(am.getByText('整個類別需填項目名稱')).toBeVisible();
    await am.getByLabel('項目名稱').fill('全區滅火器');
    await am.locator('#ia-period').selectOption('quarter');
    await am.getByRole('button', { name: '加入' }).click();
    await expect.poll(() => items).toEqual({ items: [{ assetCategoryId: 3, title: '全區滅火器', period: 'quarter', frequency: 1 }] });

    await page.locator('tr', { hasText: '1 號電梯' }).getByRole('button', { name: '代登' }).click();
    const rm = page.locator('.modal.show');
    await rm.locator('label[for="rf-r-abnormal"]').click();
    await rm.getByRole('button', { name: '儲存紀錄' }).click();
    await expect(rm.getByText('發現異常時請填寫說明')).toBeVisible();
    await rm.getByLabel('說明').fill('鋼索磨損');
    await rm.getByLabel('保養日期').fill('2026-10-02');
    await rm.getByRole('button', { name: '儲存紀錄' }).click();
    await expect.poll(() => recordBody).toEqual({
      itemId: 11, performedOn: '2026-10-02', result: 'abnormal', note: '鋼索磨損', nextDueDate: null, cost: null, reporterName: null, photoKeys: [],
    });

    await page.getByRole('button', { name: /廠商回報 QR/ }).click();
    const qm = page.locator('.modal.show');
    await qm.getByRole('button', { name: '產生 QR Code' }).click();
    await expect(qm.getByRole('img', { name: '廠商回報 QR Code' })).toHaveAttribute('src', /^data:image\/png;base64,/);
    await expect(qm).toContainText('http://localhost:5173/m/mr_abc');
    await expect(qm).toContainText('只顯示這一次');
  });

  test('vendor detail: contract over 100k shows the meeting note and sends the original file name; license expiry can be cleared', async ({ page }) => {
    let contractBody = null;
    let licensePatch = null;
    await page.route(`${API}/vendors/v-1`, (route) => route.fulfill(ok({
      vendorUid: 'v-1', name: '永大機電', taxId: '12345678', serviceCategories: ['電梯'], contactName: '林經理', phone: null, email: null, address: null, status: 'active', note: null, assetCount: 4,
    })));
    await page.route(`${API}/vendors/v-1/contracts`, (route) => {
      if (route.request().method() === 'POST') {
        contractBody = route.request().postDataJSON();
        return route.fulfill(ok({ id: 9 }));
      }
      return route.fulfill(ok([{ id: 7, title: '2026 電梯保養合約', startDate: '2026-01-01', endDate: '2026-12-31', amount: 240000, requiresMeetingResolution: true, file: null, note: null, daysToExpire: 20 }]));
    });
    await page.route(`${API}/vendors/v-1/licenses`, (route) => route.fulfill(ok([{ id: 3, staffName: '王技師', licenseName: '消防設備士', licenseNo: 'X-1', expiresOn: '2027-03-01', file: null, daysToExpire: 120 }])));
    await page.route(`${API}/vendor-licenses/3`, (route) => {
      licensePatch = route.request().postDataJSON();
      return route.fulfill(ok({ id: 3 }));
    });
    await page.route(`${API}/vendors/files`, (route) => route.fulfill(ok({ fileKey: 'vendor/2026/11/x.pdf', fileName: '合約.pdf', url: '/api/v1/admin/files/vendor/2026/11/x.pdf?exp=1&sig=s', size: 20 })));
    await loginAs(page, '/vendors/v-1');

    const row = page.locator('tr', { hasText: '2026 電梯保養合約' });
    await expect(row).toContainText('需區權會決議');
    await expect(row).toContainText('20 天後到期');

    await page.getByRole('button', { name: '+ 新增合約' }).click();
    const m = page.locator('.modal.show');
    await m.getByLabel('合約名稱').fill('2027 消防合約');
    await m.getByLabel('開始日').fill('2027-01-01');
    await m.getByLabel('結束日').fill('2027-12-31');
    await m.getByLabel('金額（元）').fill('120000');
    await expect(m.getByText('10 萬元以上的合約')).toBeVisible();
    await m.locator('#ct-file').setInputFiles({ name: '合約.pdf', mimeType: 'application/pdf', buffer: PDF });
    await expect(m.getByRole('link', { name: '合約.pdf' })).toBeVisible();
    await m.getByRole('button', { name: '儲存' }).click();
    await expect.poll(() => contractBody).toEqual({
      title: '2027 消防合約', startDate: '2027-01-01', endDate: '2027-12-31', amount: 120000, note: null, fileKey: 'vendor/2026/11/x.pdf', fileName: '合約.pdf',
    });

    await page.locator('tr', { hasText: '消防設備士' }).getByRole('button', { name: '編輯' }).click();
    await page.locator('.modal.show').getByLabel('到期日').fill('');
    await page.locator('.modal.show').getByRole('button', { name: '儲存' }).click();
    await expect.poll(() => licensePatch).toEqual({ licenseName: '消防設備士', staffName: '王技師', licenseNo: 'X-1', clearExpiresOn: true });
  });
});
