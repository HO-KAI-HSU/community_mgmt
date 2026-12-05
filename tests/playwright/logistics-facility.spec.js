// Packages and facilities (stage C-2, spec 15), backend mocked.
// Needs the dev server (npm run serve). Run: npx playwright test tests/playwright/logistics-facility.spec.js
const { test, expect } = require('@playwright/test');

const API = 'http://localhost:5168/api/v1/admin';
const user = {
  userUid: 'u-admin', displayName: '王小明', account: 'wang01',
  staffRole: { id: 2, code: 'manager', name: '一般管理者', isSystem: true },
  permissions: ['logistics:view', 'logistics:edit', 'logistics:export', 'facility:view', 'facility:edit', 'facility:export'],
  communityName: '晴空大地',
};

function ok(data, meta) {
  return { status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, message: '', data, meta }) };
}
function query(route) {
  return Object.fromEntries(new URL(route.request().url()).searchParams);
}

async function loginAs(page, redirect) {
  await page.route('**/config.js', (route) => route.fulfill({ status: 200, contentType: 'application/javascript', body: 'var config = { "host": "http://localhost:5168", "previewAuth": false };' }));
  await page.route(`${API}/auth/login`, (route) => route.fulfill(ok({ accessToken: 'a-1', expiresIn: 900, refreshToken: 'r-1', user })));
  await page.route(`${API}/auth/me`, (route) => route.fulfill(ok(user)));
  await page.goto(`/#/login?redirect=${encodeURIComponent(redirect)}`);
  await page.getByPlaceholder('帳號').fill(user.account);
  await page.getByPlaceholder('密碼').fill('secret123');
  await page.getByRole('button', { name: '登入' }).click();
}

function parcel(uid, status, extra) {
  return {
    uid, serialNo: `20261206-0${uid.slice(1)}`, householdUid: 'A-12F-1', householdLabel: 'A 棟 12F-1', recipientName: '王小美',
    logisticsType: '一般包裹', temperature: 'normal', temperatureName: '常溫', logisticsThingsName: `包裹 ${uid}`, logisticsSender: '黑貓',
    trackingNumber: `TN-${uid}`, storageLocation: 'A 櫃 3 層', status, isNotify: true, arrivedAt: '2026-12-03T02:30:00Z',
    waitingDays: status === 'arrival' || status === 'overdue' ? 3 : null, reminderCount: 1, lastRemindedAt: '2026-12-05T02:00:00Z',
    returnCarrier: null, returnTrackingNumber: null, returnedAt: null, pics: [], note: '', ...extra,
  };
}

test.describe('logistics (C-2)', () => {
  test.beforeEach(async ({ page }) => {
    await page.route('http://localhost:5168/**', (route) => route.fulfill(ok([], { page: 1, pageSize: 20, total: 0 })));
  });

  test('tabs map to status filters; waiting rows show serial, days and remind', async ({ page }) => {
    const queries = [];
    let reminded = false;
    await page.route(/\/api\/v1\/admin\/logistics\/list/, (route) => {
      const q = query(route);
      queries.push(q);
      if (q.status === 'return-requested,returned') {
        return route.fulfill(ok([parcel('L3', 'return-requested', { returnCarrier: '黑貓', returnTrackingNumber: 'R-9' })], { total: 1 }));
      }
      return route.fulfill(ok([parcel('L1', 'overdue', { temperature: 'chilled', temperatureName: '冷藏' })], { total: 1 }));
    });
    await page.route(`${API}/logistics/L1/remind`, (route) => {
      if (reminded) {
        return route.fulfill({ status: 409, contentType: 'application/json', body: JSON.stringify({ success: false, error: { code: 'CONFLICT', message: '剛才已提醒過，請 1 小時後再試', details: [] } }) });
      }
      reminded = true;
      return route.fulfill(ok(parcel('L1', 'overdue')));
    });
    await loginAs(page, '/community/logistics');

    await expect.poll(() => queries[0]).toMatchObject({ status: 'arrival,overdue' });
    const row = page.locator('tr[data-parcel="L1"]');
    await expect(row).toContainText('20261206-01');
    await expect(row).toContainText('王小美');
    await expect(row).toContainText('冷藏');
    await expect(row).toContainText('待領 3 天');
    await expect(row).toContainText('逾期未領');

    await page.getByLabel('溫層').selectOption('frozen');
    await expect.poll(() => queries[queries.length - 1]).toMatchObject({ status: 'arrival,overdue', temperature: 'frozen' });

    page.once('dialog', (dialog) => dialog.accept());
    await row.getByRole('button', { name: '提醒' }).click();
    await expect.poll(() => reminded).toBe(true);
    await expect(page.getByRole('status')).toContainText('已通知 A 棟 12F-1');
    page.once('dialog', (dialog) => dialog.accept());
    await row.getByRole('button', { name: '提醒' }).click();
    await expect(page.getByRole('status')).toContainText('剛才已提醒過，請 1 小時後再試');

    await page.getByRole('tab', { name: '退件' }).click();
    await expect.poll(() => queries[queries.length - 1].status).toBe('return-requested,returned');
    await expect(page.locator('tr[data-parcel="L3"]')).toContainText('黑貓 / R-9');
    await page.getByRole('tab', { name: '已領取' }).click();
    await expect.poll(() => queries[queries.length - 1].status).toBe('pick-up');
  });

  test('return flow: register carrier, mark returned, cancel return', async ({ page }) => {
    const calls = [];
    await page.route(/\/api\/v1\/admin\/logistics\/list/, (route) => route.fulfill(ok([parcel('L3', 'return-requested')], { total: 1 })));
    await page.route(/\/logistics\/L3\/(return-register|returned|return-cancel)$/, (route) => {
      calls.push({ path: new URL(route.request().url()).pathname.split('/').pop(), body: route.request().postDataJSON() });
      return route.fulfill(ok(parcel('L3', 'return-requested')));
    });
    await loginAs(page, '/community/logistics?tab=returns');

    const row = page.locator('tr[data-parcel="L3"]');
    await row.getByRole('button', { name: '登記退件資料' }).click();
    let modal = page.locator('.modal.show');
    await modal.getByLabel('物流公司').fill('');
    await modal.getByRole('button', { name: '儲存' }).click();
    await expect(modal).toContainText('請輸入 1～30 字的物流公司');
    await modal.getByLabel('物流公司').fill('黑貓');
    await modal.getByLabel('退件單號').fill('R-123');
    await modal.getByRole('button', { name: '儲存' }).click();
    await expect.poll(() => calls.length).toBe(1);
    expect(calls[0]).toEqual({ path: 'return-register', body: { carrier: '黑貓', trackingNumber: 'R-123', note: null } });

    await row.getByRole('button', { name: '已退回物流' }).click();
    modal = page.locator('.modal.show');
    await modal.getByRole('button', { name: '確認已退回' }).click();
    await expect.poll(() => calls.length).toBe(2);
    expect(calls[1]).toEqual({ path: 'returned', body: {} });

    page.once('dialog', (dialog) => dialog.accept());
    await row.getByRole('button', { name: '取消退件' }).click();
    await expect.poll(() => calls.length).toBe(3);
    expect(calls[2].path).toBe('return-cancel');
  });

  test('batch registration shows per-line results', async ({ page }) => {
    let body = null;
    await page.route(`${API}/logistics/batch`, (route) => {
      body = route.request().postDataJSON();
      return route.fulfill(ok({ results: [
        { index: 0, result: 'created', uid: 'n1', serialNo: '20261206-013', message: null },
        { index: 1, result: 'duplicate', message: '單號重複' },
      ] }));
    });
    await page.route(`${API}/logistics/types`, (route) => route.fulfill(ok(['一般包裹', '大型包裹', '信件/掛號', '其他'])));
    await loginAs(page, '/community/logistics');

    await page.getByRole('button', { name: '批次登記' }).click();
    const modal = page.locator('.modal.show');
    await expect(modal.getByLabel('類型').locator('option')).toHaveText(['一般包裹', '大型包裹', '信件/掛號', '其他']);
    await modal.getByLabel('溫層').selectOption('chilled');
    await modal.getByLabel('包裹清單').fill('A-12F-1, 紙箱, 7731002, 黑貓, 王小美\nB-3F-2, 信封, 7731002');
    await modal.getByRole('button', { name: '登記 2 件' }).click();
    await expect(modal.locator('[data-test="batch-summary"]')).toContainText('建立 1 件，重複 1 件');
    await expect(modal).toContainText('20261206-013');
    expect(body.notify).toBe(true);
    expect(body.items).toEqual([
      { householdUid: 'A-12F-1', logisticsType: '一般包裹', logisticsThingsName: '紙箱', trackingNumber: '7731002', logisticsSender: '黑貓', recipientName: '王小美', temperature: 'chilled' },
      { householdUid: 'B-3F-2', logisticsType: '一般包裹', logisticsThingsName: '信封', trackingNumber: '7731002', temperature: 'chilled' },
    ]);
  });

  test('report by serial and by household', async ({ page }) => {
    const queries = [];
    await page.route(/\/logistics\/report\/households/, (route) => {
      queries.push({ kind: 'households', ...query(route) });
      return route.fulfill(ok([{ household: { householdUid: 'A-12F-1', label: 'A 棟 12F-1' }, total: 12, pickedUp: 10, waiting: 1, overdue: 1, returned: 0, avgPickupDays: 1.4 }]));
    });
    await page.route(/\/logistics\/report(\?.*)?$/, (route) => {
      queries.push({ kind: 'serial', ...query(route) });
      return route.fulfill(ok([parcel('L1', 'pick-up', { pickedupBy: '王小美', pickedupAt: '2026-12-04T10:00:00Z' })], { page: 1, pageSize: 1000, total: 1, summary: { total: 1, pickedUp: 1, waiting: 0, overdue: 0, returned: 0, avgPickupDays: 1.3 } }));
    });
    await loginAs(page, '/community/logistics?tab=report');

    await expect(page.locator('[data-test="report-summary"]')).toContainText('平均領取 1.3 天');
    expect(queries[0]).toMatchObject({ kind: 'serial', pageSize: '1000' });
    expect(queries[0].from).toMatch(/^\d{4}-\d{2}-01$/);
    await page.getByLabel('報表').selectOption('household');
    await expect(page.locator('tbody')).toContainText('A 棟 12F-1');
    await expect(page.locator('tbody')).toContainText('1.4 天');
    expect(queries[queries.length - 1].kind).toBe('households');

    await page.getByLabel('起日').fill('2025-01-01');
    await page.getByRole('button', { name: '查詢' }).click();
    await expect(page.getByRole('alert')).toContainText('查詢區間最多 366 天');
  });
});

test.describe('facilities (C-2)', () => {
  test.beforeEach(async ({ page }) => {
    await page.route('http://localhost:5168/**', (route) => route.fulfill(ok([], { page: 1, pageSize: 20, total: 0 })));
  });

  test('usage tabs, overtime, staff checkout and no-show correction', async ({ page }) => {
    const queries = [];
    const calls = [];
    const now = Date.now();
    const usage = {
      reservationUid: 'U1', facility: { facilityId: 3, name: '健身房' }, household: { householdUid: 'A-12F-1', label: 'A 棟 12F-1' }, contactName: '王小美',
      peopleCount: 2, startedAt: new Date(now - 2 * 3600e3).toISOString(), endAt: new Date(now - 3600e3 + 25 * 60e3).toISOString(),
      status: 'checked_in', statusName: '使用中', checkedInAt: new Date(now - 2 * 3600e3).toISOString(), checkinType: 'qr', checkedOutAt: null, checkoutType: null, overtimeMinutes: 35,
    };
    await page.route(/\/api\/v1\/admin\/facilities\/list/, (route) => route.fulfill(ok([{ facilityId: 3, facilityName: '健身房', location: 'B1', isActive: true, maxPeople: 6 }], { total: 1 })));
    await page.route(`${API}/facilities/usage/counts`, (route) => route.fulfill(ok({ inUse: 1, autoCheckedOutToday: 0, noShowToday: 1 })));
    await page.route(/\/api\/v1\/admin\/facilities\/usage(\?.*)?$/, (route) => {
      const q = query(route);
      queries.push(q);
      if (q.status === 'no_show') return route.fulfill(ok([{ ...usage, reservationUid: 'U2', status: 'no_show', statusName: '未到', checkedInAt: null, overtimeMinutes: 0 }], { total: 1 }));
      return route.fulfill(ok([usage], { total: 1 }));
    });
    await page.route(/\/facilities\/reservations\/U\d\/(checkout|revert-no-show)$/, (route) => {
      calls.push({ path: new URL(route.request().url()).pathname, body: route.request().postDataJSON() });
      return route.fulfill(ok(usage));
    });
    await loginAs(page, '/community/facilities');

    await expect(page.locator('tr', { hasText: '健身房' }).first()).toContainText('6 人');
    await expect.poll(() => queries[0]).toMatchObject({ status: 'in_use' });
    await expect(page.getByRole('tab', { name: /使用中/ })).toContainText('1');
    const row = page.locator('tr[data-usage="U1"]');
    await expect(row).toContainText('已超時 35 分');
    await expect(row).toContainText('掃碼');

    page.once('dialog', (dialog) => dialog.accept());
    await row.getByRole('button', { name: '代為結束' }).click();
    await expect.poll(() => calls.length).toBe(1);
    expect(calls[0].path).toBe('/api/v1/admin/facilities/reservations/U1/checkout');

    await page.getByRole('tab', { name: /今日未到/ }).click();
    await expect.poll(() => queries[queries.length - 1]).toMatchObject({ status: 'no_show' });
    expect(queries[queries.length - 1].date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    page.once('dialog', (dialog) => dialog.accept('住戶有來，忘記掃碼'));
    await page.locator('tr[data-usage="U2"]').getByRole('button', { name: '更正為已使用' }).click();
    await expect.poll(() => calls.length).toBe(2);
    expect(calls[1]).toEqual({ path: '/api/v1/admin/facilities/reservations/U2/revert-no-show', body: { reason: '住戶有來，忘記掃碼' } });
  });

  test('approved reservation in its window can be checked in by staff', async ({ page }) => {
    let checkedIn = false;
    const now = Date.now();
    await page.route(/\/api\/v1\/admin\/facilities\/list/, (route) => route.fulfill(ok([{ facilityId: 3, facilityName: '健身房', location: 'B1', isActive: true }], { total: 1 })));
    await page.route(/\/api\/v1\/admin\/facilities\/reservations\/list/, (route) => route.fulfill(ok([
      { reservationUid: 'R5', facilityId: 3, facilityName: '健身房', householdUid: 'A-12F-1', contactName: '王小美', peopleCount: 3, startedAt: new Date(now - 10 * 60e3).toISOString(), endAt: new Date(now + 50 * 60e3).toISOString(), status: 'approved' },
      { reservationUid: 'R6', facilityId: 3, facilityName: '健身房', householdUid: 'B-3F-2', contactName: '陳先生', peopleCount: 1, startedAt: new Date(now + 3 * 3600e3).toISOString(), endAt: new Date(now + 4 * 3600e3).toISOString(), status: 'approved' },
    ], { total: 2 })));
    await page.route(`${API}/facilities/reservations/R5/checkin`, (route) => {
      checkedIn = true;
      return route.fulfill(ok({ reservationUid: 'R5', status: 'checked_in' }));
    });
    await loginAs(page, '/community/facilities');

    const r5 = page.locator('tr', { hasText: 'R5' });
    await expect(r5).toContainText('3');
    await expect(page.locator('tr', { hasText: 'R6' }).getByRole('button', { name: '代為入場' })).toHaveCount(0);
    page.once('dialog', (dialog) => dialog.accept());
    await r5.getByRole('button', { name: '代為入場' }).click();
    await expect.poll(() => checkedIn).toBe(true);
  });
});
