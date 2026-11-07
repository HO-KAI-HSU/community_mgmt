// Assets, loans, categories/areas and vendors (stage B-1, spec 08), backend mocked.
// Needs the dev server (npm run serve). Run: npx playwright test tests/playwright/assets.spec.js
const { test, expect } = require('@playwright/test');

const API = 'http://localhost:5168/api/v1/admin';
const tinyPng = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9WnW0tQAAAAASUVORK5CYII=', 'base64');

const user = {
  userUid: 'u-admin',
  displayName: '王小明',
  account: 'wang01',
  staffRole: { id: 1, code: 'super_admin', name: '最高管理者', isSystem: true },
  permissions: ['asset:view', 'asset:edit', 'asset:export', 'vendor:view', 'vendor:edit', 'vendor:export'],
  communityName: '晴空大地',
};

const categories = [
  { id: 3, name: '機器設備', sort: 30, isActive: true, assetCount: 12 },
  { id: 4, name: '家具用具', sort: 40, isActive: true, assetCount: 3 },
];
const areas = [
  { id: 5, name: 'A 棟', sort: 10, isActive: true, assetCount: 4 },
  { id: 6, name: '中庭', sort: 20, isActive: true, assetCount: 1 },
];
const vendors = [{ vendorUid: 'v-1', name: '永大機電' }];

function ok(data, meta) {
  return { status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, message: '', data, meta }) };
}
function fail(status, code, message, details = []) {
  return { status, contentType: 'application/json', body: JSON.stringify({ success: false, error: { code, message, details, traceId: 't-b1' } }) };
}
function query(route) {
  return Object.fromEntries(new URL(route.request().url()).searchParams);
}

const elevator = {
  assetUid: 'as-1', assetNo: 'E-0001', name: '1 號電梯', category: { id: 3, name: '機器設備' }, area: { id: 5, name: 'A 棟' },
  brand: '三菱', model: 'X1', vendor: { vendorUid: 'v-1', name: '永大機電' }, quantity: 1, loanedQuantity: 0, kind: 'fixed',
  status: 'in_use', statusName: '使用中', purchaseDate: '2016-05-01', purchaseCost: 1200000, isLoanable: false, photoUrl: null,
  updatedAt: '2026-10-28T02:00:00Z',
};
const chairs = {
  ...elevator, assetUid: 'as-2', assetNo: 'G-0103', name: '折疊椅', category: { id: 4, name: '家具用具' }, area: { id: 6, name: '中庭' },
  brand: null, model: null, vendor: null, quantity: 20, loanedQuantity: 5, kind: 'general', isLoanable: true,
};

async function loginAs(page, redirect) {
  await page.route('**/config.js', (route) =>
    route.fulfill({ status: 200, contentType: 'application/javascript', body: 'var config = { "host": "http://localhost:5168", "previewAuth": false };' })
  );
  await page.route(`${API}/auth/login`, (route) => route.fulfill(ok({ accessToken: 'a-1', expiresIn: 900, refreshToken: 'r-1', user })));
  await page.route(`${API}/auth/me`, (route) => route.fulfill(ok(user)));
  await page.route(`${API}/asset-categories`, (route) => (route.request().method() === 'GET' ? route.fulfill(ok(categories)) : route.fallback()));
  await page.route(`${API}/asset-areas`, (route) => (route.request().method() === 'GET' ? route.fulfill(ok(areas)) : route.fallback()));
  await page.route(`${API}/vendors/options`, (route) => route.fulfill(ok(vendors)));
  await page.goto(`/#/login?redirect=${redirect}`);
  await page.getByPlaceholder('帳號').fill(user.account);
  await page.getByPlaceholder('密碼').fill('secret123');
  await page.getByRole('button', { name: '登入' }).click();
}

test.describe('assets and vendors', () => {
  test.beforeEach(async ({ page }) => {
    await page.route('http://localhost:5168/**', (route) => route.fulfill(ok([], { page: 1, pageSize: 20, total: 0 })));
  });

  test('asset list: status counts, filters, register, lend', async ({ page }) => {
    const listQueries = [];
    const countQueries = [];
    let created = null;
    let loanBody = null;
    await page.route(/\/api\/v1\/admin\/assets\?/, (route) => {
      listQueries.push(query(route));
      return route.fulfill(ok([elevator, chairs], { page: 1, pageSize: 20, total: 2 }));
    });
    await page.route(/\/api\/v1\/admin\/assets\/status-counts/, (route) => {
      countQueries.push(query(route));
      return route.fulfill(ok({ in_stock: 3, in_use: 80, loaned: 1, repairing: 2, faulty: 1, idle: 0, dispose_requested: 0, disposed: 3 }));
    });
    await page.route(`${API}/assets/files`, (route) => route.fulfill(ok({ fileKey: 'asset/2026/10/p.png', fileName: 'p.png', url: '/api/v1/admin/files/asset/2026/10/p.png?exp=1&sig=a', size: 70 })));
    await page.route(`${API}/assets`, (route) => {
      created = route.request().postDataJSON();
      return route.fulfill(ok({ ...elevator, assetUid: 'as-9', assetNo: created.assetNo, name: created.name, changes: [], allowedChangeTypes: [], isDeletable: true, isEditable: true }));
    });
    await page.route(`${API}/asset-loans`, (route) => {
      loanBody = route.request().postDataJSON();
      return route.fulfill(ok({ id: 12 }));
    });
    await loginAs(page, '/community/assets');

    await expect(page.getByRole('button', { name: '維修中 2' })).toBeVisible();
    await expect(page.locator('tr', { hasText: '折疊椅' })).toContainText('（借出 5）');
    // only loanable assets with spare quantity can be lent
    await expect(page.locator('tr', { hasText: '1 號電梯' }).getByRole('button', { name: '借出' })).toHaveCount(0);

    await page.getByRole('button', { name: '維修中 2' }).click();
    await page.locator('#as-cat').selectOption('3');
    await expect.poll(() => listQueries[listQueries.length - 1]).toMatchObject({ status: 'repairing', categoryId: '3', page: '1' });
    expect(countQueries[countQueries.length - 1].status).toBeUndefined(); // counts ignore status
    expect(countQueries[countQueries.length - 1].categoryId).toBe('3');

    // lend 2 chairs
    await page.locator('tr', { hasText: '折疊椅' }).getByRole('button', { name: '借出' }).click();
    let modal = page.locator('.modal.show');
    await expect(modal).toContainText('可借 15 / 20');
    await modal.getByLabel('借用人').fill('王小美');
    await modal.getByLabel('數量').fill('16');
    await modal.getByRole('button', { name: '借出' }).click();
    await expect(modal.getByText('可借數量只剩 15')).toBeVisible();
    await modal.getByLabel('數量').fill('2');
    await modal.getByLabel('歸還期限').fill('2099-10-29T18:00');
    await modal.getByRole('button', { name: '借出' }).click();
    await expect.poll(() => loanBody).not.toBeNull();
    expect(loanBody).toEqual({ assetUid: 'as-2', householdUid: null, borrowerName: '王小美', borrowerPhone: null, quantity: 2, dueAt: '2099-10-29T10:00:00.000Z', note: null });

    // register an asset
    await page.getByRole('button', { name: '+ 登記資產' }).click();
    modal = page.locator('.modal.show');
    await modal.getByLabel('財產編號').fill('E 0002');
    await modal.getByRole('button', { name: '登記' }).click();
    await expect(modal.getByText('1～30 字，只能用英數字與 - _ .')).toBeVisible();
    await expect(modal.getByText('請選擇類別')).toBeVisible();
    await modal.getByLabel('財產編號').fill('E-0002');
    await modal.getByLabel('名稱').fill('2 號電梯');
    await modal.getByLabel('類別').selectOption('3');
    await modal.getByLabel('區域').selectOption('5');
    await modal.getByLabel('負責廠商').selectOption('v-1');
    await modal.getByLabel('資產性質').selectOption('fixed');
    await modal.getByLabel('狀態').selectOption('in_use');
    await modal.getByLabel('購置金額（元）').fill('1500000');
    await modal.getByLabel('耐用年限（年）').fill('20');
    await modal.getByLabel('殘值率（%）').fill('2');
    await modal.locator('input[type=file]').setInputFiles({ name: 'p.png', mimeType: 'image/png', buffer: tinyPng });
    await expect(modal.getByRole('img', { name: '資產照片' })).toBeVisible();
    await modal.getByRole('button', { name: '登記' }).click();
    await expect(page).toHaveURL(/#\/community\/assets\/as-9$/);
    expect(created).toMatchObject({
      assetNo: 'E-0002', name: '2 號電梯', categoryId: 3, areaId: 5, vendorUid: 'v-1', quantity: 1, kind: 'fixed', status: 'in_use',
      purchaseCost: 1500000, usefulLifeYears: 20, salvageRate: 0.02, isLoanable: false, photoKey: 'asset/2026/10/p.png',
    });
  });

  test('asset detail: change menu from the API, transfer, approve disposal, edit without status/area', async ({ page }) => {
    let detail = {
      ...elevator, usefulLifeYears: 20, salvageRate: 0.02, bookValue: 588000, locationNote: 'A 棟電梯機房', note: null, photoKey: null,
      createdAt: '2016-05-01T00:00:00Z',
      changes: [{ id: 31, type: 'repair', typeName: '送修', fromStatus: 'in_use', toStatus: 'repairing', fromArea: null, toArea: null, cost: 85000, reason: '更換鋼索', createdBy: { userUid: 'u', displayName: '王小明' }, approvedBy: null, createdAt: '2026-09-02T03:00:00Z' }],
      activeLoans: [],
      allowedChangeTypes: ['repair', 'faulty', 'idle', 'transfer', 'dispose_request'],
      isDeletable: false,
      isEditable: true,
    };
    const changes = [];
    let patched = null;
    await page.route(`${API}/assets/as-1`, (route) => {
      if (route.request().method() === 'PATCH') {
        patched = route.request().postDataJSON();
        detail = { ...detail, ...patched };
      }
      return route.fulfill(ok(detail));
    });
    await page.route(`${API}/assets/as-1/changes`, (route) => {
      const body = route.request().postDataJSON();
      changes.push(body);
      if (body.type === 'transfer') {
        detail = { ...detail, area: { id: 6, name: '中庭' }, changes: [{ id: 32, type: 'transfer', typeName: '調撥', fromStatus: 'in_use', toStatus: 'in_use', fromArea: { id: 5, name: 'A 棟' }, toArea: { id: 6, name: '中庭' }, cost: null, reason: null, createdBy: { userUid: 'u', displayName: '王小明' }, approvedBy: null, createdAt: '2026-10-28T03:00:00Z' }, ...detail.changes] };
      }
      if (body.type === 'dispose_request') {
        detail = { ...detail, status: 'dispose_requested', statusName: '報廢申請中', allowedChangeTypes: ['dispose_approve', 'dispose_reject'] };
      }
      return route.fulfill(ok(detail));
    });
    await loginAs(page, '/community/assets/as-1');

    await expect(page.getByText('NT$588,000')).toBeVisible();
    await expect(page.getByRole('cell', { name: '2026-09-02 11:00' })).toBeVisible();
    await expect(page.getByRole('button', { name: '刪除' })).toHaveCount(0); // isDeletable false

    await page.getByRole('button', { name: '登記異動' }).click();
    const menu = page.locator('.dropdown-menu.show');
    await expect(menu.locator('.dropdown-item')).toHaveText(['送修', '故障', '閒置', '調撥', '報廢申請']);
    await menu.getByText('調撥').click();
    let modal = page.locator('.modal.show');
    await modal.getByRole('button', { name: '確認調撥' }).click();
    await expect(modal.getByText('請選擇調撥到的區域')).toBeVisible();
    await modal.getByLabel('調撥到').selectOption('6');
    await modal.getByRole('button', { name: '確認調撥' }).click();
    await expect(page.getByRole('cell', { name: 'A 棟 → 中庭' })).toBeVisible();
    expect(changes[0]).toEqual({ type: 'transfer', toAreaId: 6 });

    await page.getByRole('button', { name: '登記異動' }).click();
    await page.locator('.dropdown-menu.show').getByText('報廢申請').click();
    modal = page.locator('.modal.show');
    await modal.getByRole('button', { name: '確認報廢申請' }).click();
    await expect(modal.getByText('請填寫原因')).toBeVisible();
    await modal.getByLabel('原因').fill('超過耐用年限');
    await modal.getByRole('button', { name: '確認報廢申請' }).click();
    await expect(page.getByText('報廢申請中').first()).toBeVisible();
    await page.getByRole('button', { name: '登記異動' }).click();
    await expect(page.locator('.dropdown-menu.show .dropdown-item')).toHaveText(['報廢核准', '報廢駁回']);
    await page.keyboard.press('Escape');

    // edit: area is locked and status/areaId are never sent
    await page.getByRole('button', { name: '編輯' }).click();
    modal = page.locator('.modal.show');
    await expect(modal.getByLabel('區域')).toBeDisabled();
    await modal.getByLabel('位置說明').fill('中庭倉庫');
    await modal.getByRole('button', { name: '儲存' }).click();
    await expect.poll(() => patched).not.toBeNull();
    expect(patched.locationNote).toBe('中庭倉庫');
    expect(patched).not.toHaveProperty('status');
    expect(patched).not.toHaveProperty('areaId');
    expect(patched).not.toHaveProperty('photoKey'); // unchanged photo
  });

  test('Excel import: errors block commit; valid file commits the same file', async ({ page }) => {
    let validateCalls = 0;
    let commitCalls = 0;
    await page.route(`${API}/assets/import/validate`, (route) => {
      validateCalls += 1;
      if (validateCalls === 1) {
        return route.fulfill(ok({ total: 3, valid: 2, errors: [{ row: 3, field: '類別', message: '沒有這個類別：電梯' }], newAreas: [], preview: [] }));
      }
      return route.fulfill(ok({ total: 2, valid: 2, errors: [], newAreas: ['中庭'], preview: [{ row: 2, assetNo: 'E-0003', name: '抽水馬達', category: '機器設備', area: '中庭', quantity: 1, status: 'in_use' }] }));
    });
    await page.route(`${API}/assets/import/commit`, (route) => {
      commitCalls += 1;
      expect(route.request().postDataBuffer().toString('latin1')).toContain('name="file"; filename="good.xlsx"');
      return route.fulfill(ok({ imported: 2, newAreas: ['中庭'] }));
    });
    await loginAs(page, '/community/assets');

    await page.getByRole('button', { name: 'Excel 匯入' }).click();
    const modal = page.locator('.modal.show');
    const xlsx = { mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', buffer: Buffer.from('fake') };
    await modal.locator('input[type=file]').setInputFiles({ name: 'bad.xlsx', ...xlsx });
    await expect(modal.getByText('第 3 列：類別：沒有這個類別：電梯')).toBeVisible();
    await expect(modal.getByRole('button', { name: /確認匯入/ })).toBeDisabled();

    await modal.locator('input[type=file]').setInputFiles({ name: 'good.xlsx', ...xlsx });
    await expect(modal.getByText('匯入時會自動新增區域：中庭')).toBeVisible();
    await expect(modal.getByRole('cell', { name: '抽水馬達' })).toBeVisible();
    await modal.getByRole('button', { name: '確認匯入 2 筆' }).click();
    await expect(modal.getByRole('status')).toContainText('已匯入 2 筆，並新增區域：中庭');
    expect(commitCalls).toBe(1);
  });

  test('loans tab: unreturned by default, damaged return needs a note', async ({ page }) => {
    const queries = [];
    let returned = null;
    await page.route(/\/api\/v1\/admin\/asset-loans\?/, (route) => {
      queries.push(query(route));
      return route.fulfill(ok([{
        id: 12, asset: { assetUid: 'as-2', assetNo: 'G-0103', name: '折疊椅' }, household: { householdUid: 'A-12F-1', label: 'A 棟 12F-1' },
        borrowerName: '王小美', borrowerPhone: null, quantity: 10, loanedAt: '2026-10-27T02:00:00Z', dueAt: '2026-10-27T10:00:00Z', overdue: true,
        returnedAt: null, returnCondition: null, returnNote: null, note: null, handledBy: null, returnedHandledBy: null,
      }], { page: 1, pageSize: 20, total: 1 }));
    });
    await page.route(`${API}/asset-loans/12/return`, (route) => {
      returned = route.request().postDataJSON();
      return route.fulfill(ok({ id: 12 }));
    });
    await loginAs(page, '/community/assets?tab=loans');

    await expect.poll(() => queries[0]).toMatchObject({ status: 'active', page: '1' });
    const row = page.locator('tr', { hasText: '折疊椅' });
    await expect(row).toContainText('2026-10-27 18:00（逾期）');
    await row.getByRole('button', { name: '歸還' }).click();
    const modal = page.locator('.modal.show');
    await modal.locator('label[for="lr-damaged"]').click();
    await modal.getByRole('button', { name: '確認歸還' }).click();
    await expect(modal.getByText('損壞或遺失時請填寫說明')).toBeVisible();
    await modal.getByLabel('說明').fill('2 張椅腳斷裂');
    await modal.getByRole('button', { name: '確認歸還' }).click();
    expect(returned).toEqual({ returnCondition: 'damaged', returnNote: '2 張椅腳斷裂' });
  });

  test('changing only ?tab= in the URL switches the tab (back/forward, links)', async ({ page }) => {
    await loginAs(page, '/community/assets');
    await expect(page.getByRole('button', { name: '+ 登記資產' })).toBeVisible();
    await page.goto('/#/community/assets?tab=loans');
    await expect(page.getByRole('columnheader', { name: '借出時間' })).toBeVisible();
    await page.goto('/#/community/assets?tab=lookups');
    await expect(page.getByPlaceholder('新區域名稱')).toBeVisible();
    await page.goBack();
    await expect(page.getByRole('columnheader', { name: '借出時間' })).toBeVisible();
  });

  test('categories and areas: add and deactivate', async ({ page }) => {
    const calls = [];
    await page.route(`${API}/asset-areas`, (route) => {
      calls.push(['POST area', route.request().postDataJSON()]);
      return route.fulfill(ok({ id: 7, name: 'B2', sort: 30, isActive: true, assetCount: 0 }));
    });
    await page.route(`${API}/asset-categories/4`, (route) => {
      calls.push(['PATCH category', route.request().postDataJSON()]);
      return route.fulfill(ok({ ...categories[1], isActive: false }));
    });
    await loginAs(page, '/community/assets?tab=lookups');

    await page.getByPlaceholder('新區域名稱').fill('B2');
    await page.getByRole('button', { name: '新增' }).nth(1).click();
    await expect.poll(() => calls.length).toBe(1);
    await page.locator('tr', { hasText: '家具用具' }).getByRole('button', { name: '停用' }).click();
    await expect.poll(() => calls.length).toBe(2);
    expect(calls).toEqual([['POST area', { name: 'B2' }], ['PATCH category', { isActive: false }]]);
  });

  test('vendors: list, create with service categories, deactivate', async ({ page }) => {
    const queries = [];
    let created = null;
    let patched = null;
    const vendor = {
      vendorUid: 'v-1', name: '永大機電', taxId: '12345678', serviceCategories: ['電梯', '機電'], contactName: '林經理', phone: '02-2345-6789',
      email: 'service@example.com', address: null, status: 'active', note: null, assetCount: 4, updatedAt: '2026-10-28T02:00:00Z',
    };
    await page.route(/\/api\/v1\/admin\/vendors\?/, (route) => {
      queries.push(query(route));
      return route.fulfill(ok([vendor], { page: 1, pageSize: 20, total: 1 }));
    });
    await page.route(`${API}/vendors`, (route) => {
      created = route.request().postDataJSON();
      return route.fulfill(ok({ ...vendor, vendorUid: 'v-2', ...created }));
    });
    await page.route(`${API}/vendors/v-1`, (route) => {
      patched = route.request().postDataJSON();
      return route.fulfill(ok({ ...vendor, ...patched }));
    });
    await loginAs(page, '/vendors');

    await expect(page.locator('.main-sidebar').getByText('廠商')).toBeVisible();
    await expect(page.locator('tr', { hasText: '永大機電' })).toContainText('統編 12345678');
    await page.locator('#vd-category').selectOption('電梯');
    await expect.poll(() => queries[queries.length - 1]).toMatchObject({ serviceCategory: '電梯', page: '1' });

    await page.getByRole('button', { name: '+ 新增廠商' }).click();
    let modal = page.locator('.modal.show');
    await modal.getByLabel('廠商名稱').fill('宏昇消防');
    await modal.getByLabel('統一編號').fill('1234');
    await modal.getByRole('button', { name: '儲存' }).click();
    await expect(modal.getByText('統一編號為 8 碼數字')).toBeVisible();
    await modal.getByLabel('統一編號').fill('87654321');
    await modal.locator('label[for="vf-cat-消防"]').click();
    await modal.getByLabel('自填服務類別').fill('水塔清洗');
    await modal.getByRole('button', { name: '加入' }).click();
    await modal.getByLabel('聯絡人').fill('王先生');
    await modal.getByRole('button', { name: '儲存' }).click();
    await expect.poll(() => created).not.toBeNull();
    expect(created).toEqual({
      name: '宏昇消防', taxId: '87654321', serviceCategories: ['消防', '水塔清洗'], contactName: '王先生', phone: null, email: null, address: null, note: null,
    });

    await page.locator('tr', { hasText: '永大機電' }).getByRole('button', { name: '編輯' }).click();
    modal = page.locator('.modal.show');
    await expect(modal.getByLabel('電梯')).toBeChecked();
    await modal.locator('label[for="vf-active"]').click();
    await modal.getByRole('button', { name: '儲存' }).click();
    await expect.poll(() => patched).not.toBeNull();
    expect(patched.status).toBe('inactive');
  });
});
