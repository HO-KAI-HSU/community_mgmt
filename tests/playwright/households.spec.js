// Households and ownership (stage B-4, spec 11), backend mocked.
// Needs the dev server (npm run serve). Run: npx playwright test tests/playwright/households.spec.js
const { test, expect } = require('@playwright/test');

const API = 'http://localhost:5168/api/v1/admin';
const user = {
  userUid: 'u-admin', displayName: '王小明', account: 'wang01',
  staffRole: { id: 1, code: 'super_admin', name: '最高管理者', isSystem: true },
  permissions: ['household:view', 'household:edit', 'household:export'],
  communityName: '晴空大地',
};

function ok(data, meta) {
  return { status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, message: '', data, meta }) };
}

const detail = {
  householdUid: 'A-12-1', building: 'A', floor: '12', unit: '12F-1', displayLabel: 'A 棟 12F-1', householdType: 'owner_occupied', householdTypeName: '區權戶自住',
  exclusiveArea: 98.32, ownershipRatio: 0.8123, ratioIsManual: false, isActive: true, note: null,
  owners: [
    { id: 7, name: '王大明', phone: '0912345678', email: null, shareNumerator: 1, shareDenominator: 2, share: '1/2', isRepresentative: true, account: null, note: null },
    { id: 8, name: '王小美', phone: null, email: null, shareNumerator: 1, shareDenominator: 3, share: '1/3', isRepresentative: false, account: null, note: null },
  ],
  accounts: [{ userUid: 'u-r1', displayName: '王小美', account: 'wang_m', phone: '0912***678', status: 'active', activatedAt: '2026-03-01T02:00:00Z', lastLoginAt: '2026-11-07T12:00:00Z', deviceCount: 2 }],
};

async function loginAs(page, redirect) {
  await page.route('**/config.js', (route) => route.fulfill({ status: 200, contentType: 'application/javascript', body: 'var config = { "host": "http://localhost:5168", "previewAuth": false };' }));
  await page.route(`${API}/auth/login`, (route) => route.fulfill(ok({ accessToken: 'a-1', expiresIn: 900, refreshToken: 'r-1', user })));
  await page.route(`${API}/auth/me`, (route) => route.fulfill(ok(user)));
  await page.route(`${API}/households/summary`, (route) => route.fulfill(ok({ householdCount: 3, activeHouseholdCount: 3, totalArea: 237.8, missingAreaCount: 1, manualRatioCount: 1, manualRatioSum: 30, ratioTotal: 99.87, pendingActivations: 2 })));
  await page.route(/\/api\/v1\/admin\/households\/tree/, (route) => route.fulfill(ok([
    { building: 'A', householdCount: 1, floors: [{ floor: '12', units: [{ householdUid: 'A-12-1', unit: '12F-1', displayLabel: 'A 棟 12F-1', householdType: 'owner_occupied', isActive: true, activeAccounts: 1 }] }] },
  ])));
  await page.route(/\/api\/v1\/admin\/households\?/, (route) => route.fulfill(ok([
    { householdUid: 'A-12-1', building: 'A', floor: '12', unit: '12F-1', displayLabel: 'A 棟 12F-1', householdType: 'owner_occupied', householdTypeName: '區權戶自住', exclusiveArea: 98.32, ownershipRatio: 0.8123, ratioIsManual: false, ownerNames: '王大明、王小美', representative: '王大明', activeAccounts: 1, deviceCount: 2, isActive: true },
  ], { page: 1, pageSize: 20, total: 1 })));
  await page.goto(`/#/login?redirect=${redirect}`);
  await page.getByPlaceholder('帳號').fill(user.account);
  await page.getByPlaceholder('密碼').fill('secret123');
  await page.getByRole('button', { name: '登入' }).click();
}

test.describe('households', () => {
  test.beforeEach(async ({ page }) => {
    await page.route('http://localhost:5168/**', (route) => route.fulfill(ok([], { page: 1, pageSize: 20, total: 0 })));
  });

  test('summary warns when the ratio total is not 100%; tree opens the detail', async ({ page }) => {
    await page.route(`${API}/households/A-12-1`, (route) => route.fulfill(ok(detail)));
    await loginAs(page, '/households');

    await expect(page.getByText('持分合計 99.87%，請檢查（應為 100%）')).toBeVisible();
    await expect(page.getByText('缺面積 1 戶')).toHaveClass(/text-danger/);
    await expect(page.locator('tr', { hasText: 'A 棟 12F-1' })).toContainText('0.8123%');
    await page.getByRole('treeitem', { name: /12F-1/ }).click();
    await expect(page).toHaveURL(/uid=A-12-1/);
    await expect(page.getByText('持分合計 5/6')).toBeVisible();
    await expect(page.getByText('尚可分配 1/6')).toBeVisible();
  });

  test('owners: share over 1 is blocked; label sent only when changed; unbind needs confirmation', async ({ page }) => {
    let ownerBody = null;
    let householdPatch = null;
    let unbindBody = null;
    await page.route(`${API}/households/A-12-1`, (route) => {
      if (route.request().method() === 'PATCH') {
        householdPatch = route.request().postDataJSON();
      }
      return route.fulfill(ok(detail));
    });
    await page.route(`${API}/households/A-12-1/owners`, (route) => {
      ownerBody = route.request().postDataJSON();
      return route.fulfill(ok(detail));
    });
    await page.route(`${API}/households/A-12-1/accounts/u-r1/unbind`, (route) => {
      unbindBody = route.request().postDataJSON();
      return route.fulfill(ok({ ...detail, accounts: [] }));
    });
    await loginAs(page, '/households?uid=A-12-1');

    await page.getByRole('button', { name: '新增', exact: true }).click();
    const m = page.locator('.modal.show');
    await expect(m.getByLabel('持分分子')).toHaveValue('1'); // prefilled with what's left: 1/6
    await expect(m.getByLabel('持分分母')).toHaveValue('6');
    await m.getByLabel('姓名').fill('王二明');
    await m.getByLabel('持分分母').fill('3');
    await m.getByRole('button', { name: '儲存' }).click();
    await expect(m.getByText('持分合計會超過 1（此戶尚可分配 1/6）')).toBeVisible();
    expect(ownerBody).toBeNull();
    await m.getByLabel('持分分母').fill('6');
    await m.getByRole('button', { name: '儲存' }).click();
    await expect.poll(() => ownerBody).toMatchObject({ name: '王二明', shareNumerator: 1, shareDenominator: 6, isRepresentative: false });

    await page.getByRole('button', { name: '編輯', exact: true }).first().click();
    const hm = page.locator('.modal.show');
    await expect(hm.getByLabel('戶別編號')).toBeDisabled();
    await hm.getByLabel('戶號').fill('12F-2');
    await hm.getByRole('button', { name: '儲存' }).click();
    await expect.poll(() => householdPatch).not.toBeNull();
    expect(householdPatch.unit).toBe('12F-2');
    expect(householdPatch).not.toHaveProperty('displayLabel'); // left to the API's auto-label rule

    await page.getByRole('tab', { name: /住戶帳號/ }).click();
    await page.locator('tr', { hasText: 'wang_m' }).getByRole('button', { name: '解除綁定' }).click();
    const um = page.locator('.modal.show');
    await expect(um).toContainText('APP 會立即登出');
    await um.getByLabel('原因（選填）').fill('已搬離');
    await um.getByRole('button', { name: '確認解除' }).click();
    await expect.poll(() => unbindBody).toEqual({ reason: '已搬離' });
  });

  test('activation: identity confirmation required before approving', async ({ page }) => {
    let approved = null;
    await page.route(/\/api\/v1\/admin\/activations\?/, (route) => route.fulfill(ok([
      { userUid: 'u-p1', displayName: '林小美', account: 'lin_m', email: 'lin@example.com', phone: '0912***000', loginMethods: ['password', 'google'], registeredAt: '2026-11-07T03:00:00Z', hasActiveCode: true },
    ], { page: 1, pageSize: 20, total: 1 })));
    await page.route(/\/api\/v1\/admin\/households\/options/, (route) => route.fulfill(ok([{ householdUid: 'A-12-1', label: 'A 棟 12F-1', building: 'A' }])));
    await page.route(`${API}/activations/u-p1/approve`, (route) => {
      approved = route.request().postDataJSON();
      return route.fulfill(ok({}));
    });
    await loginAs(page, '/households?tab=activations');

    await expect(page.getByRole('tab', { name: /待開通/ })).toContainText('2');
    const row = page.locator('tr', { hasText: 'lin_m' });
    await expect(row).toContainText('帳號密碼、Google');
    await expect(row).toContainText('等候中');
    await row.getByRole('button', { name: '開通' }).click();
    const m = page.locator('.modal.show');
    await m.getByLabel('選擇戶別').selectOption('A-12-1');
    await expect(m.getByRole('button', { name: '開通' })).toBeDisabled();
    await m.locator('label[for="ap-confirmed"]').click();
    await m.getByLabel('顯示名稱').fill('林小美（A12F-1）');
    await m.getByRole('button', { name: '開通' }).click();
    await expect.poll(() => approved).toEqual({ householdUid: 'A-12-1', displayName: '林小美（A12F-1）' });
  });
});
