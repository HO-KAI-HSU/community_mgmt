// Organization pages (stage B-3, spec 10), backend mocked.
// Needs the dev server (npm run serve). Run: npx playwright test tests/playwright/org.spec.js
const { test, expect } = require('@playwright/test');

const API = 'http://localhost:5168/api/v1/admin';
const user = {
  userUid: 'u-admin', displayName: '王小明', account: 'wang01',
  staffRole: { id: 1, code: 'super_admin', name: '最高管理者', isSystem: true },
  permissions: ['staff:view', 'staff:edit', 'attendance:view', 'attendance:edit', 'committee:view', 'committee:edit', 'directory:view', 'directory:edit'],
  communityName: '晴空大地',
};

function ok(data, meta) {
  return { status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, message: '', data, meta }) };
}

const staffMember = {
  staffUid: 's-1', name: '陳保全', jobTitle: { id: 3, name: '保全' }, shift: { id: 6, name: '晚班', startTime: '19:00', endTime: '07:00' },
  phone: '0912345678', employmentStatus: 'active', hiredOn: '2025-03-01', leftOn: null, account: null, patrolUid: 'P1', vendor: null,
  nearestLicenseExpiry: null, licenseExpiringSoon: false, licenses: [], note: null,
};

async function loginAs(page, redirect) {
  await page.route('**/config.js', (route) => route.fulfill({ status: 200, contentType: 'application/javascript', body: 'var config = { "host": "http://localhost:5168", "previewAuth": false };' }));
  await page.route(`${API}/auth/login`, (route) => route.fulfill(ok({ accessToken: 'a-1', expiresIn: 900, refreshToken: 'r-1', user })));
  await page.route(`${API}/auth/me`, (route) => route.fulfill(ok(user)));
  await page.route(`${API}/job-titles`, (route) => route.fulfill(ok([{ id: 3, name: '保全', sort: 30, isActive: true, staffCount: 4 }])));
  await page.route(`${API}/shifts`, (route) => route.fulfill(ok([{ id: 6, name: '晚班', startTime: '19:00', endTime: '07:00', overnight: true, lateGraceMinutes: 5, staffCount: 2 }])));
  await page.route(`${API}/staff/options`, (route) => route.fulfill(ok([{ staffUid: 's-1', name: '陳保全' }])));
  await page.goto(`/#/login?redirect=${redirect}`);
  await page.getByPlaceholder('帳號').fill(user.account);
  await page.getByPlaceholder('密碼').fill('secret123');
  await page.getByRole('button', { name: '登入' }).click();
}

test.describe('organization pages', () => {
  test.beforeEach(async ({ page }) => {
    await page.route('http://localhost:5168/**', (route) => route.fulfill(ok([], { page: 1, pageSize: 20, total: 0 })));
  });

  test('staff: bind an APP account (accounts bound to others are disabled), shift grace', async ({ page }) => {
    let patched = null;
    let grace = null;
    await page.route(`${API}/staff/s-1`, (route) => {
      if (route.request().method() === 'PATCH') {
        patched = route.request().postDataJSON();
        return route.fulfill(ok(staffMember));
      }
      return route.fulfill(ok(staffMember));
    });
    await page.route(/\/api\/v1\/admin\/app-accounts\/options/, (route) => route.fulfill(ok([
      { userUid: 'u-g1', displayName: '林保全', account: 'lin_g', phone: '0912***678', role: 'guard', householdUid: null, householdLabel: null, boundStaffUid: 's-9', boundStaffName: '林保全' },
      { userUid: 'u-g2', displayName: '陳保全', account: 'chen_g', phone: '0933***111', role: 'guard', householdUid: null, householdLabel: null, boundStaffUid: null, boundStaffName: null },
    ])));
    await page.route(`${API}/shifts/6`, (route) => {
      grace = route.request().postDataJSON();
      return route.fulfill(ok({}));
    });
    await loginAs(page, '/staff/s-1');

    await page.getByRole('button', { name: '編輯', exact: true }).first().click();
    const m = page.locator('.modal.show');
    await m.locator('#sf-account').fill('保全');
    await m.getByRole('button', { name: '查詢' }).click();
    await expect(m.getByRole('button', { name: /林保全（lin_g）/ })).toBeDisabled();
    await expect(m.getByText('已綁定在職人員：林保全')).toBeVisible();
    await m.getByRole('button', { name: /陳保全（chen_g）/ }).click();
    await m.getByRole('button', { name: '儲存' }).click();
    await expect.poll(() => patched).not.toBeNull();
    expect(patched.userUid).toBe('u-g2');
    expect(patched.jobTitleId).toBe(3);

    await page.goto('/#/staff?tab=titles');
    await page.getByLabel('晚班 遲到寬限分鐘').fill('10');
    await page.locator('tr', { hasText: '晚班' }).getByRole('button', { name: '儲存' }).click();
    await expect.poll(() => grace).toEqual({ lateGraceMinutes: 10 });
  });

  test('attendance: status flags, approve and reject corrections', async ({ page }) => {
    const reviews = [];
    await page.route(/\/api\/v1\/admin\/attendance\?/, (route) => route.fulfill(ok([{
      id: 501, staff: { staffUid: 's-1', name: '陳保全', jobTitle: '保全' }, workDate: '2026-11-06', shift: { id: 6, name: '晚班' },
      clockInAt: '2026-11-06T11:07:00Z', clockOutAt: null, clockInPhotoUrl: null, clockOutPhotoUrl: null, late: true, lateMinutes: 7,
      earlyLeave: false, missingIn: false, missingOut: true, corrected: false, status: 'missing_out', statusName: '未打下班', workMinutes: null, pendingCorrection: true,
    }], { page: 1, pageSize: 20, total: 1 })));
    await page.route(/\/api\/v1\/admin\/attendance\/corrections\?/, (route) => route.fulfill(ok([
      { id: 12, attendanceId: 501, staff: { staffUid: 's-1', name: '陳保全' }, workDate: '2026-11-06', field: 'out', requestedTime: '2026-11-06T23:00:00Z', reason: '忘記打卡', status: 'pending', requestedAt: '2026-11-07T01:00:00Z' },
      { id: 13, attendanceId: 502, staff: { staffUid: 's-1', name: '陳保全' }, workDate: '2026-11-05', field: 'in', requestedTime: '2026-11-05T11:00:00Z', reason: '手機沒電', status: 'pending', requestedAt: '2026-11-06T01:00:00Z' },
    ], { page: 1, pageSize: 20, total: 2 })));
    await page.route(/\/api\/v1\/admin\/attendance\/corrections\/\d+\/(approve|reject)/, (route) => {
      reviews.push([route.request().url().replace(API, ''), route.request().postDataJSON()]);
      return route.fulfill(ok({}));
    });
    await loginAs(page, '/attendance');

    const row = page.locator('tr', { hasText: '2026-11-06' });
    await expect(row).toContainText('19:07'); // 11:07Z
    await expect(row).toContainText('未打卡');
    await expect(row).toContainText('未打下班');
    await expect(row).toContainText('補打卡待審');
    await expect(page.getByRole('tab', { name: /補打卡審核/ })).toContainText('2');

    page.once('dialog', (d) => d.accept());
    await page.getByRole('tab', { name: /補打卡審核/ }).click();
    const first = page.locator('tr', { hasText: '忘記打卡' });
    await expect(first).toContainText('下班 07:00');
    await first.getByRole('button', { name: '核准' }).click();
    await page.locator('tr', { hasText: '手機沒電' }).getByRole('button', { name: '駁回…' }).click();
    await page.locator('.modal.show').getByRole('button', { name: '確認駁回' }).click();
    await expect(page.locator('.modal.show').getByText('請填寫駁回原因')).toBeVisible();
    await page.locator('.modal.show').getByLabel('駁回原因').fill('當日無排班');
    await page.locator('.modal.show').getByRole('button', { name: '確認駁回' }).click();
    await expect.poll(() => reviews).toEqual([
      ['/attendance/corrections/12/approve', null],
      ['/attendance/corrections/13/reject', { reason: '當日無排班' }],
    ]);
  });

  test('directory: create an internal-only entry', async ({ page }) => {
    let created = null;
    await page.route(`${API}/directory`, (route) => {
      if (route.request().method() === 'POST') {
        created = route.request().postDataJSON();
        return route.fulfill(ok({ id: 9 }));
      }
      return route.fulfill(ok([{ id: 5, name: '大同水電', category: '水電', phone: '02-2999-0000', address: null, hours: '08:00–20:00', note: null, visibleToResidents: true, sort: 10 }]));
    });
    await loginAs(page, '/directory');

    await expect(page.locator('tr', { hasText: '大同水電' })).toContainText('是');
    await page.getByRole('button', { name: '新增', exact: true }).click();
    const m = page.locator('.modal.show');
    await m.getByRole('button', { name: '儲存' }).click();
    await expect(m.getByText('請填寫類別、名稱與電話')).toBeVisible();
    await m.getByLabel('類別').fill('警消');
    await m.getByLabel('名稱').fill('三重分局');
    await m.getByLabel('電話').fill('110');
    await m.locator('label[for="df-visible"]').click();
    await m.getByRole('button', { name: '儲存' }).click();
    await expect.poll(() => created).toEqual({
      category: '警消', name: '三重分局', phone: '110', hours: null, address: null, note: null, sort: null, visibleToResidents: false,
    });
  });
});
