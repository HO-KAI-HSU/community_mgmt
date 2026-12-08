// Fees (stage C-3, spec 17), backend mocked.
// Needs the dev server (npm run serve). Run: npx playwright test tests/playwright/fees.spec.js
const { test, expect } = require('@playwright/test');

const API = 'http://localhost:5168/api/v1/admin';
const user = {
  userUid: 'u-admin', displayName: '王小明', account: 'wang01',
  staffRole: { id: 2, code: 'manager', name: '一般管理者', isSystem: true },
  permissions: ['fee:view', 'fee:edit', 'fee:export'],
  communityName: '晴空大地',
};

function ok(data, meta) {
  return { status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, message: '', data, meta }) };
}
function fail(status, message, details) {
  return { status, contentType: 'application/json', body: JSON.stringify({ success: false, error: { code: 'CONFLICT', message, details: details || [] } }) };
}
function query(route) {
  return Object.fromEntries(new URL(route.request().url()).searchParams);
}
function thisMonth() {
  return new Date(Date.now() + 8 * 3600 * 1000).toISOString().slice(0, 7);
}
function today() {
  return new Date(Date.now() + 8 * 3600 * 1000).toISOString().slice(0, 10);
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

const settings = { current: { effectiveMonth: '2026-01', unitPricePerPing: 60, dueDay: 15, autoGenerate: false }, upcoming: null, history: [] };
const items = [{ id: 2, name: '汽車位清潔費', monthlyAmount: 300, isActive: true, householdCount: 1, note: null }];

function bill(uid, extra) {
  return {
    billUid: uid, billMonth: thisMonth(), household: { householdUid: 'TEST-A-101', label: 'TEST A 101' }, amount: 2084, paidAmount: 0, balance: 2084,
    dueDate: `${thisMonth()}-15`, status: 'unpaid', statusName: '未繳', overdue: false, overdueDays: 0, lastPaidOn: null, lastRemindedAt: null, voidReason: null, ...extra,
  };
}

test.describe('fees', () => {
  test.beforeEach(async ({ page }) => {
    await page.route('http://localhost:5168/**', (route) => route.fulfill(ok([], { page: 1, pageSize: 20, total: 0 })));
    await page.route(`${API}/fee-settings`, (route) => route.fulfill(ok(settings)));
    await page.route(`${API}/fee-items`, (route) => route.fulfill(ok(items)));
  });

  test('generate previews first, lists missing households, then generates without notifying', async ({ page }) => {
    const calls = [];
    await page.route(`${API}/fee-bills/generate`, (route) => {
      const body = route.request().postDataJSON();
      calls.push(body);
      if (!body.allowMissing) return route.fulfill(fail(409, '有 1 戶無法計費，請先補面積或固定金額', [{ field: 'B-3F-2', message: 'B 棟 3F-2' }]));
      return route.fulfill(ok({ month: body.month, created: 120, skipped: 3, missing: [{ householdUid: 'B-3F-2', label: 'B 棟 3F-2' }], totalAmount: 250080 }));
    });
    await loginAs(page, '/fees');

    await page.getByRole('button', { name: '產生帳單' }).click();
    const modal = page.locator('.modal.show');
    // AdminLTE hides the custom checkbox input; click its label.
    await modal.locator('label[for="fg-notify"]').click();
    await expect(modal.getByLabel('通知住戶（每戶一則帳單通知）')).not.toBeChecked();
    await modal.getByRole('button', { name: '試算' }).click();
    const preview = modal.locator('[data-test="generate-preview"]');
    await expect(preview).toContainText('將產生 120 戶，共 250,080 元');
    await expect(preview).toContainText('1 戶無法計費');
    await expect(preview).toContainText('B 棟 3F-2');
    expect(calls.map((c) => [c.dryRun, c.allowMissing])).toEqual([[true, false], [true, true]]);

    await modal.getByRole('button', { name: '確認產生' }).click();
    await expect(modal).toContainText('已產生 120 戶');
    expect(calls[2]).toMatchObject({ dryRun: false, allowMissing: true, notify: false, householdUid: null, month: thisMonth() });
  });

  test('bills: summary, pay a bill, reverse a payment in the detail', async ({ page }) => {
    let paid = null;
    let reversed = null;
    const queries = [];
    await page.route(/\/api\/v1\/admin\/fee-bills(\?.*)?$/, (route) => {
      queries.push(query(route));
      return route.fulfill(ok([bill('b1', { overdue: true, overdueDays: 5 })], { total: 1, summary: { billCount: 123, totalAmount: 256000, paidAmount: 230000, unpaidCount: 10, overdueCount: 4, collectionRate: 89.8 } }));
    });
    await page.route(`${API}/fee-bills/months`, (route) => route.fulfill(ok([{ month: thisMonth(), billCount: 123, totalAmount: 256000, paidAmount: 230000, collectionRate: 89.8, overdueCount: 4 }])));
    await page.route(`${API}/fee-bills/b1/payments`, (route) => {
      paid = route.request().postDataJSON();
      return route.fulfill(ok({ ...bill('b1', { status: 'paid', paidAmount: 2084, balance: 0 }), payments: [{ id: 31, amount: 2084, receiptNo: 'R20261206-001' }] }));
    });
    await page.route(`${API}/fee-bills/b1`, (route) => route.fulfill(ok({
      ...bill('b1', { status: 'paid', paidAmount: 2084, balance: 0 }),
      lines: [{ kind: 'base', name: '管理費', detail: '29.74 坪 × 60 元', quantity: 1, unitAmount: 1784, amount: 1784 }, { kind: 'item', name: '汽車位清潔費', detail: null, quantity: 1, unitAmount: 300, amount: 300 }],
      payments: [{ id: 31, amount: 2084, method: 'cash', methodName: '現金', paidOn: today(), receiptNo: 'R20261206-001', handledBy: { displayName: '櫃台' }, reversed: false, reversalOf: null }],
    })));
    await page.route(`${API}/fee-payments/31/reverse`, (route) => {
      reversed = route.request().postDataJSON();
      return route.fulfill(ok({}));
    });
    await loginAs(page, '/fees');

    await expect(page.locator('[data-test="bill-summary"]')).toContainText('收繳率 89.8%');
    expect(queries[0]).toMatchObject({ month: thisMonth() });
    const row = page.locator('tr[data-bill="b1"]');
    await expect(row).toContainText('未繳・逾期 5 天');

    await row.getByRole('button', { name: '登錄繳費' }).click();
    const modal = page.locator('.modal.show');
    await expect(modal.getByLabel('金額')).toHaveValue('2084');
    await modal.getByLabel('金額').fill('3000');
    await modal.getByRole('button', { name: '登錄繳費' }).click();
    await expect(modal).toContainText('金額超過未繳餘額 2,084 元');
    await modal.getByLabel('金額').fill('2084');
    await modal.getByRole('button', { name: '登錄繳費' }).click();
    await expect(modal.locator('[data-test="payment-result"]')).toContainText('R20261206-001');
    expect(paid).toEqual({ amount: 2084, method: 'cash', paidOn: today(), receiptNo: null, note: null });
    await modal.locator('.modal-footer').getByRole('button', { name: '關閉' }).click();

    await row.getByRole('button', { name: '明細' }).click();
    const detail = page.locator('.modal.show');
    await expect(detail.locator('[data-test="bill-lines"]')).toContainText('29.74 坪 × 60 元');
    page.once('dialog', (dialog) => dialog.accept('收錯戶'));
    await detail.locator('tr[data-payment="31"]').getByRole('button', { name: '沖銷…' }).click();
    await expect.poll(() => reversed).toEqual({ reason: '收錯戶' });
  });

  test('arrears: pay several months at once and remind', async ({ page }) => {
    let paid = null;
    let reminded = 0;
    const arrear = { household: { householdUid: 'TEST-A-101', label: 'TEST A 101' }, months: ['2026-10', '2026-11'], billCount: 2, balance: 6240, oldestDueDate: '2026-10-15', maxOverdueDays: 52, lastRemindedAt: null };
    await page.route(/\/fee-bills\/arrears/, (route) => route.fulfill(ok([arrear], { summary: { householdCount: 1, balance: 6240 } })));
    await page.route(`${API}/fee-households/TEST-A-101/payments`, (route) => {
      paid = route.request().postDataJSON();
      return route.fulfill(ok({ receiptNo: 'R20261206-004', amount: 6240, allocations: [{ billUid: 'x', billMonth: '2026-10', amount: 3120, status: 'paid' }, { billUid: 'y', billMonth: '2026-11', amount: 3120, status: 'paid' }] }));
    });
    await page.route(`${API}/fee-households/TEST-A-101/remind`, (route) => {
      reminded += 1;
      return reminded > 1 ? route.fulfill(fail(409, '剛才已提醒過，請 1 小時後再試')) : route.fulfill(ok({}));
    });
    await loginAs(page, '/fees?tab=arrears');

    await expect(page.locator('[data-test="arrears-summary"]')).toContainText('6,240');
    const row = page.locator('tr[data-arrear="TEST-A-101"]');
    page.once('dialog', (dialog) => dialog.accept());
    await row.getByRole('button', { name: '提醒' }).click();
    await expect(page.getByRole('status')).toContainText('已提醒 TEST A 101');
    page.once('dialog', (dialog) => dialog.accept());
    await row.getByRole('button', { name: '提醒' }).click();
    await expect(page.getByRole('status')).toContainText('剛才已提醒過');

    await row.getByRole('button', { name: '收款' }).click();
    const modal = page.locator('.modal.show');
    await expect(modal).toContainText('欠 2 期（2026-10、2026-11）共 6,240 元');
    await modal.getByLabel('方式').selectOption('transfer');
    await modal.getByLabel('收據號碼').fill('R-TEST-1');
    await modal.getByRole('button', { name: '登錄繳費' }).click();
    await expect(modal.locator('[data-test="payment-result"]')).toContainText('2026-11');
    expect(paid).toEqual({ amount: 6240, method: 'transfer', paidOn: today(), receiptNo: 'R-TEST-1', note: null });
  });

  test('payments: daily totals by method', async ({ page }) => {
    const queries = [];
    await page.route(/\/api\/v1\/admin\/fee-payments(\?.*)?$/, (route) => {
      queries.push(query(route));
      return route.fulfill(ok([
        { id: 31, receiptNo: 'R1', household: { label: 'TEST A 101' }, billMonth: '2026-12', amount: 2084, method: 'cash', methodName: '現金', paidOn: today(), handledBy: { displayName: '櫃台' }, reversed: true },
        { id: 32, receiptNo: 'R1', household: { label: 'TEST A 101' }, billMonth: '2026-12', amount: -2084, method: 'cash', methodName: '現金', paidOn: today(), reversalOf: 31, reversalReason: '收錯戶' },
      ], { total: 2, summary: { cash: 0, transfer: 3120, other: 0, total: 3120, count: 3 } }));
    });
    await loginAs(page, '/fees?tab=payments');

    await expect(page.locator('[data-test="payments-summary"]')).toContainText('合計 3,120 元');
    expect(queries[0]).toMatchObject({ from: today(), to: today() });
    await expect(page.locator('tr[data-payment="32"]')).toContainText('沖銷：收錯戶');
    await expect(page.locator('tr[data-payment="31"]').getByRole('button', { name: '沖銷…' })).toHaveCount(0);
  });

  test('household settings: fixed amount and items; rates and items tab', async ({ page }) => {
    let saved = null;
    let rate = null;
    const hhQueries = [];
    await page.route(/\/api\/v1\/admin\/fee-households(\?.*)?$/, (route) => {
      hhQueries.push(query(route));
      return route.fulfill(ok([
        { household: { householdUid: 'TEST-A-101', label: 'TEST A 101' }, exclusiveArea: 98.32, ping: 29.74, fixedAmount: null, baseAmount: 1784, items: [], monthlyTotal: 1784, billable: true, note: null, itemCount: 0 },
        { household: { householdUid: 'TEST-A-102', label: 'TEST A 102' }, exclusiveArea: null, ping: null, fixedAmount: null, baseAmount: null, items: [], monthlyTotal: null, billable: false, note: null, itemCount: 0 },
      ], { total: 2 }));
    });
    await page.route(`${API}/fee-households/TEST-A-101`, (route) => {
      saved = route.request().postDataJSON();
      return route.fulfill(ok({}));
    });
    await page.route(`${API}/fee-settings`, (route) => {
      if (route.request().method() === 'PUT') rate = route.request().postDataJSON();
      return route.fulfill(ok(settings));
    });
    await loginAs(page, '/fees?tab=households');

    await expect(page.locator('tr[data-fee-household="TEST-A-102"]')).toContainText('無法計費');
    await page.locator('tr[data-fee-household="TEST-A-101"]').getByRole('button', { name: '設定' }).click();
    const modal = page.locator('.modal.show');
    await modal.locator('label[for="fhm-fixed"]').click();
    await modal.getByRole('spinbutton', { name: '固定金額' }).fill('5000');
    await modal.getByRole('button', { name: '+ 加項目' }).click();
    await modal.getByLabel('附加項目 1').selectOption('2');
    await modal.getByLabel('數量 1').fill('2');
    await modal.getByLabel('備註').fill('店面');
    await modal.getByRole('button', { name: '儲存' }).click();
    await expect.poll(() => saved).toEqual({ fixedAmount: 5000, items: [{ itemId: 2, quantity: 2 }], note: '店面' });

    await page.getByRole('tab', { name: '費率與項目' }).click();
    await expect(page.locator('[data-test="fee-rates"]')).toContainText('60 元');
    await page.getByLabel('每坪單價（元）').fill('65.5');
    await page.getByLabel('繳費日（每月）').fill('29');
    await page.getByRole('button', { name: '儲存費率' }).click();
    await expect(page.getByText('繳費日需為每月 1～28 日')).toBeVisible();
    await page.getByLabel('繳費日（每月）').fill('10');
    await page.getByRole('button', { name: '儲存費率' }).click();
    await expect.poll(() => rate).toMatchObject({ unitPricePerPing: 65.5, dueDay: 10, autoGenerate: false });

    await page.locator('tr[data-fee-item="2"]').getByRole('link', { name: '1 戶' }).click();
    await expect.poll(() => hhQueries[hhQueries.length - 1]).toMatchObject({ itemId: '2' });
  });
});
