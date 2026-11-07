// Back-office accounts, roles and change password (stage A batch 1), with the backend mocked.
// Needs the dev server (npm run serve). Run: npx playwright test tests/playwright/accounts.spec.js
const { test, expect } = require('@playwright/test');

const API = 'http://localhost:5168/api/v1/admin';

const admin = {
  userUid: 'u-admin',
  displayName: '王小明',
  account: 'wang01',
  staffRole: { id: 1, code: 'super_admin', name: '最高管理者', isSystem: true },
  permissions: ['account:view', 'account:edit', 'account:export', 'rule:view'],
  communityName: '晴空大地',
};

const modules = [
  { module: 'account', name: '帳號與權限', group: '系統', actions: ['view', 'edit', 'export'] },
  { module: 'audit', name: '稽核紀錄', group: '系統', actions: ['view', 'export'] },
  { module: 'announcement', name: '社區公告', group: '效能管理', actions: ['view', 'edit', 'export'] },
];

function roles() {
  return [
    { id: 1, code: 'super_admin', name: '最高管理者', isSystem: true, isEditable: false, accountCount: 1, permissions: [] },
    {
      id: 3, code: 'front_desk', name: '櫃台', isSystem: true, isEditable: true, accountCount: 1,
      permissions: [{ module: 'announcement', view: true, edit: true, export: false }],
    },
    { id: 7, code: 'custom_7', name: '清潔主管', isSystem: false, isEditable: true, accountCount: 0, permissions: [] },
  ];
}

const staff = [
  {
    userUid: 'u-admin', displayName: '王小明', account: 'wang01', phone: '0911000111', appRole: 'admin',
    staffRole: { id: 1, code: 'super_admin', name: '最高管理者', isSystem: true }, staffStatus: 'active',
    lastWebLoginAt: '2026-10-27T02:00:00Z', inactive: false, createdAt: '2026-03-01T02:00:00Z',
  },
  {
    userUid: 'u-lee', displayName: '李大華', account: 'lee88', phone: '0912345678', appRole: 'admin',
    staffRole: { id: 3, code: 'front_desk', name: '櫃台', isSystem: true }, staffStatus: 'active',
    lastWebLoginAt: '2026-09-01T03:00:00Z', inactive: true, createdAt: '2026-03-01T02:00:00Z',
  },
];

function ok(data, meta) {
  return { status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, message: '', data, meta }) };
}
function fail(status, code, message, details = []) {
  return { status, contentType: 'application/json', body: JSON.stringify({ success: false, error: { code, message, details, traceId: 't-1' } }) };
}

// Anything not mocked by a test gets an empty success, so tests never reach a real backend.
// Registered first: routes added later take priority.
async function mockEverythingElse(page) {
  await page.route('http://localhost:5168/**', (route) =>
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, message: '', data: [], meta: { page: 1, pageSize: 20, total: 0 } }) })
  );
}

async function setup(page) {
  await page.route('**/config.js', (route) =>
    route.fulfill({ status: 200, contentType: 'application/javascript', body: 'var config = { "host": "http://localhost:5168", "previewAuth": false };' })
  );
  await page.route(`${API}/auth/login`, (route) =>
    route.fulfill(ok({ accessToken: 'a-1', expiresIn: 900, refreshToken: 'r-1', user: admin }))
  );
  await page.route(`${API}/auth/me`, (route) => route.fulfill(ok(admin)));
  await page.route(`${API}/permission-modules`, (route) => route.fulfill(ok(modules)));
  await page.route(`${API}/staff-roles`, (route) => (route.request().method() === 'GET' ? route.fulfill(ok(roles())) : route.fallback()));
  await page.goto('/#/login?redirect=/system/accounts');
  await page.getByPlaceholder('帳號').fill('wang01');
  await page.getByPlaceholder('密碼').fill('secret123');
  await page.getByRole('button', { name: '登入' }).click();
}

test.describe('accounts and roles', () => {
  test.beforeEach(async ({ page }) => {
    await mockEverythingElse(page);
  });

  test('lists accounts with filters, Taiwan time and paging', async ({ page }) => {
    const queries = [];
    await page.route(/\/api\/v1\/admin\/staff-accounts\?/, (route) => {
      queries.push(new URL(route.request().url()).searchParams.toString());
      return route.fulfill(ok(staff, { page: 1, pageSize: 20, total: 2 }));
    });
    await setup(page);

    await expect(page.getByRole('heading', { name: '帳號與權限' })).toBeVisible();
    await expect(page.locator('.main-sidebar').getByText('帳號與權限')).toBeVisible();
    const row = page.locator('tr', { hasText: '李大華' });
    await expect(row).toContainText('櫃台');
    await expect(row).toContainText('2026-09-01 11:00'); // UTC 03:00 -> Taiwan 11:00
    await expect(row.locator('td').nth(3)).toHaveClass(/text-danger/);
    // can't remove yourself
    await expect(page.locator('tr', { hasText: '王小明' }).getByRole('button', { name: '移除' })).toHaveCount(0);
    await expect(page.getByText('共 2 筆')).toBeVisible();

    await page.getByLabel('搜尋').fill('lee');
    await page.locator('#sa-role').selectOption('3');
    await page.getByText('只看多日未登入').click();
    await page.getByRole('button', { name: '查詢' }).click();
    await expect.poll(() => queries[queries.length - 1]).toBe('keyword=lee&staffRoleId=3&inactiveOnly=true&page=1&pageSize=20');
  });

  test('assigns a back-office role to an APP account', async ({ page }) => {
    await page.route(/\/api\/v1\/admin\/staff-accounts\?/, (route) => route.fulfill(ok(staff, { page: 1, pageSize: 20, total: 2 })));
    await page.route(/\/api\/v1\/admin\/staff-accounts\/candidates/, (route) =>
      route.fulfill(ok([{ userUid: 'u-chen', displayName: '陳保全', account: 'chen_g', phone: '0933000000', appRole: 'guard' }]))
    );
    let created = null;
    let attempts = 0;
    await page.route(`${API}/staff-accounts`, (route) => {
      if (route.request().method() !== 'POST') return route.fallback();
      attempts += 1;
      created = route.request().postDataJSON();
      if (attempts === 1) return route.fulfill(fail(409, 'CONFLICT', '此帳號已有後台身分'));
      return route.fulfill(ok({ ...staff[1], userUid: 'u-chen' }));
    });
    await setup(page);

    await page.getByRole('button', { name: '+ 指派後台身分' }).click();
    const modal = page.locator('.modal.show');
    await modal.getByLabel('搜尋 APP 帳號').fill('陳');
    await modal.getByRole('button', { name: '搜尋' }).click();
    await modal.getByText('陳保全（chen_g）').click();
    await modal.getByLabel('後台角色').selectOption('3');
    await modal.getByRole('button', { name: '指派' }).click();
    await expect(modal.getByRole('alert')).toHaveText('此帳號已有後台身分');
    expect(created).toEqual({ userUid: 'u-chen', staffRoleId: 3 });

    await modal.getByRole('button', { name: '指派' }).click();
    await expect(page.locator('.modal.show')).toHaveCount(0);
  });

  test('edits a role permission matrix', async ({ page }) => {
    await page.route(/\/api\/v1\/admin\/staff-accounts\?/, (route) => route.fulfill(ok(staff, { page: 1, pageSize: 20, total: 2 })));
    let saved = null;
    await page.route(`${API}/staff-roles/3/permissions`, (route) => {
      saved = route.request().postDataJSON();
      return route.fulfill(ok(roles()[1]));
    });
    await setup(page);
    await page.getByRole('tab', { name: '角色與權限' }).click();

    // built-in super admin: everything checked and locked
    await page.getByRole('option', { name: /最高管理者/ }).click();
    const auditExport = page.getByLabel('稽核紀錄 匯出');
    await expect(auditExport).toBeChecked();
    await expect(auditExport).toBeDisabled();
    await expect(page.getByRole('button', { name: '儲存' })).toHaveCount(0);

    await page.getByRole('option', { name: /櫃台/ }).click();
    await expect(page.getByLabel('社區公告 編輯')).toBeChecked();
    await page.getByLabel('稽核紀錄 匯出').check();
    await expect(page.getByLabel('稽核紀錄 檢視')).toBeChecked(); // export implies view
    await page.getByLabel('社區公告 檢視').uncheck();
    await expect(page.getByLabel('社區公告 編輯')).not.toBeChecked(); // clearing view clears edit
    await page.getByRole('button', { name: '儲存' }).click();
    await expect.poll(() => saved).toEqual({ permissions: [{ module: 'audit', view: true, edit: false, export: true }] });

    // role with accounts can't be deleted; system roles have no delete button
    await expect(page.getByRole('button', { name: '刪除角色' })).toHaveCount(0);
    await page.getByRole('option', { name: /清潔主管/ }).click();
    await expect(page.getByRole('button', { name: '刪除角色' })).toBeEnabled();
  });

  test('a newly created role opens with its own name and saves only its permissions', async ({ page }) => {
    await page.route(/\/api\/v1\/admin\/staff-accounts\?/, (route) => route.fulfill(ok(staff, { page: 1, pageSize: 20, total: 2 })));
    await setup(page);
    // registered after setup() so these mocks win over setup's GET staff-roles
    let list = roles();
    const writes = [];
    await page.route(`${API}/staff-roles`, (route) => {
      if (route.request().method() === 'POST') {
        const created = { id: 9, code: 'custom_9', name: route.request().postDataJSON().name, isSystem: false, isEditable: true, accountCount: 0, permissions: [] };
        list = [...list, created];
        return route.fulfill(ok(created));
      }
      return route.fulfill(ok(list));
    });
    await page.route(/\/api\/v1\/admin\/staff-roles\/9/, (route) => {
      writes.push([route.request().method(), route.request().url().replace(API, ''), route.request().postDataJSON()]);
      return route.fulfill(ok(list[list.length - 1]));
    });
    await page.getByRole('tab', { name: '角色與權限' }).click();
    await page.getByRole('option', { name: /最高管理者/ }).click();

    await page.getByRole('button', { name: '+ 新增角色' }).click();
    await page.locator('.modal.show').getByLabel('角色名稱').fill('清潔主管');
    await page.locator('.modal.show').getByRole('button', { name: '建立' }).click();
    await expect(page.locator('#role-name')).toHaveValue('清潔主管');
    await page.getByLabel('社區公告 編輯').check();
    await page.getByRole('button', { name: '儲存' }).click();
    await expect.poll(() => writes.length).toBe(1);
    expect(writes[0]).toEqual(['PUT', '/staff-roles/9/permissions', { permissions: [{ module: 'announcement', view: true, edit: true, export: false }] }]);
  });

  test('change password logs out and returns to login', async ({ page }) => {
    await page.route(/\/api\/v1\/admin\/staff-accounts\?/, (route) => route.fulfill(ok(staff, { page: 1, pageSize: 20, total: 2 })));
    let body = null;
    let attempts = 0;
    await page.route(`${API}/auth/password`, (route) => {
      attempts += 1;
      body = route.request().postDataJSON();
      if (attempts === 1) {
        return route.fulfill(fail(400, 'INVALID_REQUEST', '目前密碼錯誤', [{ field: 'currentPassword', message: '目前密碼錯誤' }]));
      }
      return route.fulfill(ok(null));
    });
    await setup(page);

    await page.getByText('王小明（最高管理者）').click();
    await page.getByText('變更密碼').click();
    const modal = page.locator('.modal.show');
    await modal.getByLabel('目前密碼').fill('secret123');
    await modal.getByLabel('新密碼', { exact: true }).fill('short');
    await modal.getByRole('button', { name: '變更密碼' }).click();
    await expect(modal.getByText('新密碼需為 8～100 個字元')).toBeVisible();
    expect(attempts).toBe(0);

    await modal.getByLabel('新密碼', { exact: true }).fill('newpass123');
    await modal.getByLabel('確認新密碼').fill('newpass123');
    await modal.getByRole('button', { name: '變更密碼' }).click();
    await expect(modal.locator('.invalid-feedback', { hasText: '目前密碼錯誤' })).toBeVisible();

    await modal.getByRole('button', { name: '變更密碼' }).click();
    expect(body).toEqual({ currentPassword: 'secret123', newPassword: 'newpass123' });
    await expect(page).toHaveURL(/#\/login\?reason=password/);
    await expect(page.getByRole('status')).toHaveText('密碼已變更，請用新密碼重新登入');
  });
});
