// Audit logs, API access logs, system settings and home counts (stage A batch 2), backend mocked.
// Needs the dev server (npm run serve). Run: npx playwright test tests/playwright/system.spec.js
const { test, expect } = require('@playwright/test');

const API = 'http://localhost:5168/api/v1/admin';

function userWith(permissions) {
  return {
    userUid: 'u-admin',
    displayName: '王小明',
    account: 'wang01',
    staffRole: { id: 2, code: 'manager', name: '一般管理者', isSystem: true },
    permissions,
    communityName: '晴空大地',
  };
}

const modules = [
  { module: 'account', name: '帳號與權限', group: '系統', actions: ['view', 'edit', 'export'] },
  { module: 'audit', name: '稽核紀錄', group: '系統', actions: ['view', 'export'] },
];

function ok(data, meta) {
  return { status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, message: '', data, meta }) };
}
function fail(status, code, message, details = []) {
  return { status, contentType: 'application/json', body: JSON.stringify({ success: false, error: { code, message, details, traceId: 't-9' } }) };
}

// Anything not mocked by a test gets an empty success, so tests never reach a real backend.
// Registered first: routes added later take priority.
async function mockEverythingElse(page) {
  await page.route('http://localhost:5168/**', (route) =>
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, message: '', data: [], meta: { page: 1, pageSize: 20, total: 0 } }) })
  );
}

async function loginAs(page, user, redirect) {
  await page.route('**/config.js', (route) =>
    route.fulfill({ status: 200, contentType: 'application/javascript', body: 'var config = { "host": "http://localhost:5168", "previewAuth": false };' })
  );
  await page.route(`${API}/auth/login`, (route) => route.fulfill(ok({ accessToken: 'a-1', expiresIn: 900, refreshToken: 'r-1', user })));
  await page.route(`${API}/auth/me`, (route) => route.fulfill(ok(user)));
  await page.route(`${API}/permission-modules`, (route) => route.fulfill(ok(modules)));
  await page.goto(`/#/login?redirect=${redirect}`);
  await page.getByPlaceholder('帳號').fill(user.account);
  await page.getByPlaceholder('密碼').fill('secret123');
  await page.getByRole('button', { name: '登入' }).click();
}

test.describe('system pages', () => {
  test.beforeEach(async ({ page }) => {
    await mockEverythingElse(page);
  });

  test('audit logs: default 7 days, change table, filter by person', async ({ page }) => {
    const queries = [];
    await page.route(/\/api\/v1\/admin\/audit-logs\?/, (route) => {
      queries.push(Object.fromEntries(new URL(route.request().url()).searchParams));
      return route.fulfill(ok([
        {
          id: 1203, createdAt: '2026-10-27T02:12:00Z', user: { userUid: 'u-admin', displayName: '王小明' }, channel: 'web',
          module: 'account', action: 'staff_account.update', actionName: '變更後台帳號', targetType: 'app_user', targetId: '9a2b',
          ip: '192.168.0.10', detail: { staffRoleId: [3, 2] },
        },
        {
          id: 1202, createdAt: '2026-10-27T00:01:00Z', user: null, channel: 'worker', module: 'patrol',
          action: 'patrol_task.generate', actionName: '產生每日任務', targetType: null, targetId: null, ip: null, detail: { count: 12 },
        },
        {
          id: 1201, createdAt: '2026-10-26T23:00:00Z', user: { userUid: 'u-admin', displayName: '王小明' }, channel: 'web', module: 'account',
          action: 'staff_role.set_permissions', actionName: '設定角色權限', targetType: 'staff_role', targetId: '3', ip: '192.168.0.10',
          detail: {
            before: [{ module: 'rule', view: true }, { module: 'audit', view: true }],
            after: [{ module: 'rule', view: true }, { module: 'audit', view: false }],
          },
        },
      ], { page: 1, pageSize: 20, total: 3 }));
    });
    await loginAs(page, userWith(['audit:view', 'audit:export']), '/system/audit');

    await expect(page.getByRole('cell', { name: '2026-10-27 10:12' })).toBeVisible();
    const first = queries[0];
    expect(first.page).toBe('1');
    expect(Object.keys(first).sort()).toEqual(['from', 'page', 'pageSize', 'to']);
    // 7 days inclusive
    expect((Date.parse(first.to) - Date.parse(first.from)) / 86400000).toBe(6);

    await expect(page.getByRole('cell', { name: '系統' })).toBeVisible();
    await page.getByRole('cell', { name: /變更後台帳號/ }).click();
    const changeTable = page.locator('.change-table');
    await expect(changeTable.locator('tbody tr')).toHaveText(['staffRoleId32']);

    // before/after lists of objects are shown as JSON, not as a change table
    await page.getByRole('cell', { name: /設定角色權限/ }).click();
    await expect(page.locator('.change-table')).toHaveCount(0);
    await expect(page.locator('.detail-row pre')).toContainText('"module": "audit"');

    await page.getByRole('link', { name: '王小明' }).first().click();
    await expect.poll(() => queries[queries.length - 1].userUid).toBe('u-admin');
    await expect(page.getByText('人員：王小明')).toBeVisible();

    // more than a year is stopped before calling the API
    const calls = queries.length;
    await page.getByLabel('開始日期').fill('2025-01-01');
    await page.getByRole('button', { name: '查詢' }).click();
    await expect(page.getByRole('alert')).toHaveText('期間最多 1 年');
    expect(queries.length).toBe(calls);
  });

  test('API access logs: method filter, unauthenticated row, detail bodies', async ({ page }) => {
    const queries = [];
    await page.route(/\/api\/v1\/admin\/api-access-logs\?/, (route) => {
      queries.push(Object.fromEntries(new URL(route.request().url()).searchParams));
      return route.fulfill(ok([
        {
          id: 58231, createdAt: '2026-10-27T02:12:03.123Z', traceId: 'trace-a', user: { userUid: 'u-admin', displayName: '王小明', account: 'wang01' },
          attemptedAccount: null, staffRole: { id: 2, name: '一般管理者' }, method: 'PATCH', path: '/api/v1/admin/staff-accounts/9a2b',
          route: 'api/v1/admin/staff-accounts/{userUid}', queryString: null, module: 'account', statusCode: 200, durationMs: 41, ip: '192.168.0.10', hasBody: true,
        },
        {
          id: 58230, createdAt: '2026-10-27T02:05:40Z', traceId: 'trace-b', user: null, attemptedAccount: 'lee88', staffRole: null,
          method: 'POST', path: '/api/v1/admin/auth/login', route: 'api/v1/admin/auth/login', queryString: null, module: null,
          statusCode: 401, durationMs: 220, ip: '192.168.0.11', hasBody: true,
        },
      ], { page: 1, pageSize: 20, total: 2 }));
    });
    await page.route(`${API}/api-access-logs/58231`, (route) => route.fulfill(ok({
      id: 58231, createdAt: '2026-10-27T02:12:03.123Z', traceId: 'trace-a', user: { userUid: 'u-admin', displayName: '王小明', account: 'wang01' },
      staffRole: { id: 2, name: '一般管理者' }, method: 'PATCH', path: '/api/v1/admin/staff-accounts/9a2b', queryString: null,
      statusCode: 200, durationMs: 41, ip: '192.168.0.10', userAgent: 'Mozilla/5.0 Test',
      requestBody: { staffRoleId: 2 }, responseBody: '{"success":true,"data":{"userUid"', requestTruncated: false, responseTruncated: true,
    })));
    await loginAs(page, userWith(['audit:view']), '/system/audit?tab=access');

    await expect(page.getByRole('cell', { name: '2026-10-27 10:12:03' })).toBeVisible();
    expect(queries[0].from).toBe(queries[0].to); // default: today only
    expect(queries[0].method).toBeUndefined();
    await expect(page.getByText('(lee88)')).toBeVisible();
    await expect(page.getByRole('cell', { name: '401' })).toHaveClass(/text-danger/);
    await expect(page.getByRole('button', { name: '匯出' })).toHaveCount(0); // no audit:export

    // custom-control checkboxes are toggled through their labels
    await page.locator('label[for="acl-m-GET"]').click();
    await page.locator('label[for="acl-m-POST"]').click();
    await expect(page.getByLabel('GET')).not.toBeChecked();
    await page.getByRole('button', { name: '查詢' }).click();
    await expect.poll(() => queries[queries.length - 1].method).toBe('PUT,PATCH,DELETE');

    await page.getByRole('cell', { name: '/staff-accounts/9a2b' }).click();
    const modal = page.locator('.modal.show');
    await expect(modal.getByText('Mozilla/5.0 Test')).toBeVisible();
    await expect(modal.locator('pre').first()).toContainText('"staffRoleId": 2');
    await expect(modal.getByText('超過 16 KB，已截斷')).toBeVisible();
    await expect(modal.locator('pre').nth(1)).toHaveText('{"success":true,"data":{"userUid"');
  });

  test('settings: validates, sends all six fields, shows server field errors', async ({ page }) => {
    const saved = [];
    let current = { communityName: '晴空大地', baPortalUrl: '', logisticsOverdueDays: 3, logisticsMaxReminders: 3, staffInactiveDays: 30, alarmEscalateMinutes: 15 };
    await page.route(`${API}/settings`, (route) => {
      if (route.request().method() === 'GET') return route.fulfill(ok(current));
      const body = route.request().postDataJSON();
      saved.push(body);
      if (saved.length === 1) {
        return route.fulfill(fail(400, 'INVALID_REQUEST', '欄位格式錯誤', [{ field: 'baPortalUrl', message: '網址無法連線' }]));
      }
      current = body;
      return route.fulfill(ok(body));
    });
    await loginAs(page, userWith(['account:view', 'account:edit']), '/system/settings');

    await expect(page.getByLabel('社區名稱')).toHaveValue('晴空大地');
    await expect(page.getByRole('button', { name: '儲存' })).toBeDisabled();

    await page.getByLabel('包裹逾期天數').fill('45');
    await page.getByRole('button', { name: '儲存' }).click();
    await expect(page.getByText('請輸入 1～30 的整數')).toBeVisible();
    expect(saved.length).toBe(0);

    await page.getByLabel('包裹逾期天數').fill('5');
    await page.getByLabel('中央監控入口網址').fill('https://ba.example/');
    await page.getByRole('button', { name: '儲存' }).click();
    await expect(page.getByText('網址無法連線')).toBeVisible();
    expect(saved[0]).toEqual({ communityName: '晴空大地', baPortalUrl: 'https://ba.example/', logisticsOverdueDays: 5, logisticsMaxReminders: 3, staffInactiveDays: 30, alarmEscalateMinutes: 15 });

    await page.getByRole('button', { name: '儲存' }).click();
    await expect(page.getByRole('status')).toHaveText('已儲存');
    await expect(page.getByRole('button', { name: '儲存' })).toBeDisabled();
  });

  test('settings are read-only without account:edit', async ({ page }) => {
    await page.route(`${API}/settings`, (route) => route.fulfill(ok({ communityName: '晴空大地', baPortalUrl: '', logisticsOverdueDays: 3, logisticsMaxReminders: 3, staffInactiveDays: 30, alarmEscalateMinutes: 15 })));
    await loginAs(page, userWith(['account:view']), '/system/settings');
    await expect(page.getByLabel('社區名稱')).toBeDisabled();
    await expect(page.getByRole('button', { name: '儲存' })).toHaveCount(0);
  });

  test('home shows only the counts the API returns', async ({ page }) => {
    await page.route(`${API}/dashboard/summary`, (route) => route.fulfill(ok({
      logisticsUnclaimed: 37, logisticsOverdue: 5, logisticsReturnPending: 2, reservationsPending: null,
      activationsPending: null, announcementsActive: 4, visitorsOnSite: null, depositsUnclaimed: null, alarmsOpen: null,
    })));
    await loginAs(page, userWith(['logistics:view']), '/');
    const cards = page.locator('.metric-card');
    await expect(cards.locator('.metric-label')).toHaveText(['未領取包裹', '未退貨', '上架中公告']);
    await expect(cards.first()).toContainText('37');
    await expect(cards.first()).toContainText('逾期 5');
    await cards.first().click();
    await expect(page).toHaveURL(/#\/community\/logistics$/);
  });
});
