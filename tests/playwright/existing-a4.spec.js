// Existing pages in the new backend mode (stage A4: LegacyMode=false), backend mocked.
// Needs the dev server (npm run serve). Run: npx playwright test tests/playwright/existing-a4.spec.js
const { test, expect } = require('@playwright/test');

const API = 'http://localhost:5168/api/v1/admin';

const user = {
  userUid: 'u-admin',
  displayName: '王小明',
  account: 'wang01',
  staffRole: { id: 2, code: 'manager', name: '一般管理者', isSystem: true },
  permissions: ['logistics:view', 'logistics:edit', 'facility:view', 'facility:edit', 'rule:view', 'rule:edit', 'patrol:view', 'patrol:edit'],
  communityName: '晴空大地',
};

function ok(data, meta) {
  return { status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, message: '', data, meta }) };
}
function fail(status, code, message, details = []) {
  return { status, contentType: 'application/json', body: JSON.stringify({ success: false, error: { code, message, details, traceId: 't-4' } }) };
}
function query(route) {
  return Object.fromEntries(new URL(route.request().url()).searchParams);
}
function taipeiToday() {
  return new Date(Date.now() + 8 * 3600 * 1000).toISOString().slice(0, 10);
}

async function loginAs(page, redirect) {
  await page.route('**/config.js', (route) =>
    route.fulfill({ status: 200, contentType: 'application/javascript', body: 'var config = { "host": "http://localhost:5168", "previewAuth": false };' })
  );
  await page.route(`${API}/auth/login`, (route) => route.fulfill(ok({ accessToken: 'a-1', expiresIn: 900, refreshToken: 'r-1', user })));
  await page.route(`${API}/auth/me`, (route) => route.fulfill(ok(user)));
  await page.goto(`/#/login?redirect=${redirect}`);
  await page.getByPlaceholder('帳號').fill(user.account);
  await page.getByPlaceholder('密碼').fill('secret123');
  await page.getByRole('button', { name: '登入' }).click();
}

function parcel(uId, status, extra = {}) {
  return {
    uId, householdUid: 'A-12F-1', logisticsType: '一般包裹', logisticsThingsName: `包裹 ${uId}`, logisticsSender: '黑貓',
    trackingNumber: `TN-${uId}`, status, isNotify: true, arrivedAt: '2026-10-27T02:30:00Z', pickupDeadlineAt: '2026-10-30T15:59:00Z',
    pics: [], note: '', ...extra,
  };
}

test.describe('existing pages, new backend mode', () => {
  test.beforeEach(async ({ page }) => {
    await page.route('http://localhost:5168/**', (route) => route.fulfill(ok([], { page: 1, pageSize: 20, total: 0 })));
  });

  test('logistics: server paging, Taiwan time, signed pickup, return with reason', async ({ page }) => {
    const listQueries = [];
    let pickupBody = null;
    let returnBody = null;
    await page.route(/\/api\/v1\/admin\/logistics\/list/, (route) => {
      listQueries.push(query(route));
      return route.fulfill(ok([parcel('L1', 'arrival'), parcel('L2', 'pick-up')], { page: Number(query(route).page), pageSize: 20, total: 45 }));
    });
    await page.route(`${API}/logistics/L1/pickup`, (route) => {
      const req = route.request();
      pickupBody = { contentType: req.headers()['content-type'], text: req.postDataBuffer().toString('latin1'), utf8: req.postDataBuffer().toString('utf8') };
      return route.fulfill(ok(parcel('L1', 'pick-up')));
    });
    await page.route(`${API}/logistics/L1/return`, (route) => {
      returnBody = route.request().postDataJSON();
      return route.fulfill(fail(409, 'CONFLICT', '只有未領取的包裹可以退件'));
    });
    await loginAs(page, '/community/logistics');

    const row = page.locator('tr', { hasText: '包裹 L1' });
    await expect(row).toContainText('2026-10-27 10:30'); // 02:30Z
    await expect(row).toContainText('截止：2026-10-30 23:59');
    expect(listQueries[0]).toMatchObject({ page: '1', pageSize: '20' });
    await expect(page.getByText('共 45 筆')).toBeVisible();
    await page.getByRole('button', { name: '下一頁' }).click();
    await expect.poll(() => listQueries[listQueries.length - 1].page).toBe('2');

    // picked-up parcels can't be signed for or returned again
    const done = page.locator('tr', { hasText: '包裹 L2' });
    await expect(done.getByRole('button', { name: '簽收' })).toBeDisabled();
    await expect(done.getByRole('button', { name: '退件' })).toBeDisabled();

    await row.getByRole('button', { name: '簽收' }).click();
    const modal = page.locator('.modal.show');
    await modal.getByRole('button', { name: '確認簽收' }).click();
    await expect(modal.getByText('請輸入取件人')).toBeVisible();
    await expect(modal.getByText('請取件人簽名')).toBeVisible();
    await modal.getByLabel('取件人').fill('王小美');
    const box = await modal.locator('canvas').boundingBox();
    await page.mouse.move(box.x + 20, box.y + 40);
    await page.mouse.down();
    await page.mouse.move(box.x + 120, box.y + 90, { steps: 5 });
    await page.mouse.move(box.x + 220, box.y + 50, { steps: 5 });
    await page.mouse.up();
    await modal.getByRole('button', { name: '確認簽收' }).click();
    await expect.poll(() => pickupBody).not.toBeNull();
    expect(pickupBody.contentType).toContain('multipart/form-data');
    expect(pickupBody.text).toContain('name="pickedupBy"');
    expect(pickupBody.utf8).toMatch(/name="pickedupBy"\r\n\r\n王小美\r\n/);
    expect(pickupBody.text).toMatch(/name="signature"; filename="signature.png"\r\nContent-Type: image\/png/);
    // Playwright doesn't expose the binary part of multipart bodies; the PNG itself is checked against the real backend.
    await expect(page.locator('.modal.show')).toHaveCount(0);

    await row.getByRole('button', { name: '退件' }).click();
    const ret = page.locator('.modal.show');
    await ret.getByLabel('退件原因').fill('收件人拒收');
    await ret.getByRole('button', { name: '確認退件' }).click();
    expect(returnBody).toEqual({ reason: '收件人拒收' });
    await expect(ret.getByRole('alert')).toHaveText('退件失敗：只有未領取的包裹可以退件');
  });

  test('logistics: view the pickup signature of a picked-up parcel', async ({ page }) => {
    await page.route(/\/api\/v1\/admin\/logistics\/list/, (route) =>
      route.fulfill(ok([parcel('L1', 'arrival'), parcel('L2', 'pick-up')], { page: 1, pageSize: 20, total: 2 })));
    await page.route(`${API}/logistics/L2`, (route) =>
      route.fulfill(ok(parcel('L2', 'pick-up', { pickedupBy: '王小美', signatureUrl: '/api/v1/admin/files/logistics/sig.png?exp=1&sig=s' }))));
    await loginAs(page, '/community/logistics');

    await expect(page.locator('tr', { hasText: '包裹 L1' }).getByRole('button', { name: '簽名' })).toHaveCount(0);
    await page.locator('tr', { hasText: '包裹 L2' }).getByRole('button', { name: '簽名' }).click();
    const modal = page.locator('.modal.show');
    await expect(modal).toContainText('取件人：王小美');
    await expect(modal.getByRole('img', { name: '取件人簽名' })).toHaveAttribute('src', 'http://localhost:5168/api/v1/admin/files/logistics/sig.png?exp=1&sig=s');
  });

  test('facilities: pending filter by default, approve and reject with reason', async ({ page }) => {
    const queries = [];
    let rejectBody = null;
    let approved = false;
    await page.route(/\/api\/v1\/admin\/facilities\/list/, (route) => {
      expect(query(route).pageSize).toBe('1000');
      return route.fulfill(ok([{ facilityId: 7, facilityName: '音樂館', location: 'B1', isActive: true }], { page: 1, pageSize: 1000, total: 1 }));
    });
    await page.route(/\/api\/v1\/admin\/facilities\/reservations\/list/, (route) => {
      queries.push(query(route));
      return route.fulfill(ok([
        { reservationUid: 'R1', facilityId: 7, facilityName: '音樂館', householdUid: 'A-12F-1', contactName: '王小美', startedAt: '2026-11-01T06:00:00Z', endAt: '2026-11-01T08:00:00Z', status: 'pending' },
        { reservationUid: 'R2', facilityId: 7, facilityName: '音樂館', householdUid: 'B-3F-2', contactName: '陳先生', startedAt: '2026-11-02T06:00:00Z', endAt: '2026-11-02T07:00:00Z', status: 'approved' },
      ], { page: 1, pageSize: 20, total: 2 }));
    });
    await page.route(`${API}/facilities/reservations/R1/approve`, (route) => {
      approved = true;
      return route.fulfill(ok({ reservationUid: 'R1', status: 'approved' }));
    });
    await page.route(`${API}/facilities/reservations/R1/reject`, (route) => {
      rejectBody = route.request().postDataJSON();
      return route.fulfill(ok({ reservationUid: 'R1', status: 'rejected' }));
    });
    let patched = false;
    await page.route(/\/api\/v1\/admin\/facilities\/reservations\/R\d$/, (route) => {
      patched = true;
      return route.fallback();
    });
    await loginAs(page, '/community/facilities');

    await expect.poll(() => queries[0]).toMatchObject({ status: 'pending', page: '1', pageSize: '20' });
    const pending = page.locator('tr', { hasText: 'R1' });
    await expect(pending).toContainText('2026-11-01 14:00 ~ 16:00');
    await expect(pending).toContainText('待審核');
    await expect(page.locator('tr', { hasText: 'R2' }).getByRole('button', { name: '核准' })).toHaveCount(0);

    page.once('dialog', (dialog) => dialog.accept());
    await pending.getByRole('button', { name: '核准' }).click();
    await expect.poll(() => approved).toBe(true);

    await pending.getByRole('button', { name: '駁回…' }).click();
    const modal = page.locator('.modal.show');
    await modal.getByRole('button', { name: '確認駁回' }).click();
    await expect(modal.getByText('請輸入駁回原因')).toBeVisible();
    await modal.getByLabel('駁回原因').fill('當日場地維修');
    await modal.getByRole('button', { name: '確認駁回' }).click();
    expect(rejectBody).toEqual({ reason: '當日場地維修' });
    expect(patched).toBe(false); // status is never changed through PATCH

    await page.locator('#rv-status').selectOption('');
    await page.locator('#rv-facility').selectOption('7');
    await expect.poll(() => queries[queries.length - 1]).toMatchObject({ facilityId: '7', page: '1' });
    expect(queries[queries.length - 1].status).toBeUndefined();
  });

  test('rules: type id, UTC times, notify flag', async ({ page }) => {
    const ruleQueries = [];
    let created = null;
    await page.route(`${API}/rule-types`, (route) => route.fulfill(ok([
      { id: 3, name: '公共設施', sort: 10, isActive: true, ruleCount: 1 },
      { id: 4, name: '財務', sort: 20, isActive: true, ruleCount: 0 },
    ])));
    await page.route(/\/api\/v1\/admin\/rules(\?|$)/, (route) => {
      if (route.request().method() === 'POST') {
        created = route.request().postDataJSON();
        return route.fulfill(ok({ uId: 'RULE-9', type: '財務', ruleTypeId: 4, title: created.title, startAt: created.startAt, endAt: created.endAt, isPublic: created.isPublic, files: [], visitCount: 0, updatedAt: '2026-10-28T01:00:00Z' }));
      }
      ruleQueries.push(query(route));
      return route.fulfill(ok([
        { uId: 'RULE-1', type: '公共設施', ruleTypeId: 3, title: '公共設施管理辦法', startAt: '2026-10-01T00:00:00Z', endAt: '2026-12-31T15:59:00Z', isPublic: true, files: [], visitCount: 132, updatedAt: '2026-10-20T02:00:00Z' },
      ], { page: 1, pageSize: 1000, total: 1 }));
    });
    await loginAs(page, '/community/rules');

    await expect.poll(() => ruleQueries[0]).toMatchObject({ page: '1', pageSize: '1000' });
    const row = page.locator('tr', { hasText: '公共設施管理辦法' });
    await expect(row).toContainText('2026-10-01 08:00 ~ 2026-12-31 23:59');
    await expect(row).toContainText('2026-10-20 10:00');

    await page.locator('select').filter({ hasText: '財務' }).first().selectOption('4');
    await page.getByRole('button', { name: '套用篩選' }).click();
    await expect.poll(() => ruleQueries[ruleQueries.length - 1]).toMatchObject({ ruleTypeId: '4', type: '財務' });

    await page.getByRole('button', { name: '新增公約' }).click();
    const panel = page.locator('.crud-design-panel');
    await panel.locator('select').nth(1).selectOption('4'); // 公約類別 (the first select is the item list)
    await panel.locator('input[type="text"]').nth(1).fill('財務管理辦法'); // after 公約編號
    await panel.locator('input[type="datetime-local"]').nth(0).fill('2026-11-01T09:00');
    await panel.locator('input[type="datetime-local"]').nth(1).fill('2026-12-31T18:00');
    await panel.locator('select').filter({ hasText: '上架中' }).selectOption('下架');
    await panel.locator('select').filter({ hasText: '是' }).last().selectOption('是');
    await panel.getByRole('button', { name: '確認新增公約' }).click();
    await expect.poll(() => created).not.toBeNull();
    expect(created).toMatchObject({
      ruleTypeId: 4,
      type: '財務',
      title: '財務管理辦法',
      startAt: '2026-11-01T01:00:00.000Z',
      endAt: '2026-12-31T10:00:00.000Z',
      isPublic: false,
      notifyOnUpdate: true,
    });
  });

  test('patrol: monthly schedules, one-month option, generate today\'s tasks', async ({ page }) => {
    const writes = [];
    let generateBody = null;
    await page.route(/\/api\/v1\/admin\/patrol\/(\w+)\/list/, (route) => {
      const kind = route.request().url().match(/patrol\/(\w+)\/list/)[1];
      const data = {
        class: [{ id: 1, patrolClassName: '夜班', startTime: '20:00:00', endTime: '08:00:00', isActive: true }],
        point: [{ id: 5, patrolPointName: '大門', isActive: true }],
        person: [{ patrolUid: 'P1', patrolName: '陳保全', isActive: true }],
        line: [
          { id: 10, patrolLineName: 'B 棟外圍', isActive: true, patrolLineMapPoints: [{ patrolPointId: 5, seqNumber: 1 }] },
          { id: 11, patrolLineName: '地下室', isActive: true, patrolLineMapPoints: [{ patrolPointId: 5, seqNumber: 1 }] },
        ],
        management: [
          { id: 100, patrolLineId: 10, patrolClassId: 1, patrolUid: 'P1', patrolYear: 2026, patrolMonth: 10, repeatMonthly: true, isActive: true },
          { id: 101, patrolLineId: 11, patrolClassId: 1, patrolUid: 'P1', patrolYear: 2026, patrolMonth: 11, repeatMonthly: false, isActive: true },
        ],
      }[kind] || [];
      return route.fulfill(ok(data, { page: 1, pageSize: 1000, total: data.length }));
    });
    await page.route(/\/api\/v1\/admin\/patrol\/(line|management)\/\d+$/, (route) => {
      writes.push([route.request().method(), route.request().url().replace(API, ''), route.request().postDataJSON()]);
      return route.fulfill(ok({}));
    });
    await page.route(`${API}/patrol/tasks/generate`, (route) => {
      generateBody = route.request().postDataJSON();
      return route.fulfill(ok({ date: taipeiToday(), created: 3 }));
    });
    await loginAs(page, '/community/patrol');

    await expect(page.locator('tr', { hasText: 'B 棟外圍' })).toContainText('每月');
    await expect(page.locator('tr', { hasText: '地下室' })).toContainText('僅 2026/11');

    await page.getByRole('button', { name: '立即產生今日任務' }).click();
    await expect(page.getByRole('status')).toHaveText('已產生 3 筆今日任務');
    expect(generateBody).toEqual({ date: taipeiToday() });

    // switch B 棟外圍 to one month only: the kept schedule is patched
    await page.locator('tr', { hasText: 'B 棟外圍' }).getByRole('button', { name: '編輯' }).click();
    const panel = page.locator('.crud-design-panel', { has: page.locator('select', { hasText: '每月延續' }) });
    await panel.locator('select').filter({ hasText: '每月延續' }).selectOption('僅本月');
    await panel.getByRole('button', { name: /儲存/ }).click();
    await expect.poll(() => writes.find((w) => w[1] === '/patrol/management/100')).toEqual(['PATCH', '/patrol/management/100', { repeatMonthly: false }]);
  });

  test('patrol: lookup lists 1000, tasks for today, Taiwan task times', async ({ page }) => {
    const seen = {};
    await page.route(/\/api\/v1\/admin\/patrol\/(\w+)\/list/, (route) => {
      const kind = route.request().url().match(/patrol\/(\w+)\/list/)[1];
      seen[kind] = query(route);
      if (kind === 'task') {
        return route.fulfill(ok([
          { patrolDate: taipeiToday(), taskSeqNumber: 1, patrolClassName: '夜班', patrolLineName: 'B 棟外圍', patrolPersonName: '陳保全', patrolUid: 'P1', startTime: `${taipeiToday()}T20:00:00+08:00`, endTime: `${taipeiToday()}T21:00:00+08:00`, patrolStatus: 'not-started' },
        ], { page: 1, pageSize: 100, total: 130 }));
      }
      if (kind === 'statistic') {
        return route.fulfill(ok([{ generatedAt: '2026-10-28T10:00:00+08:00', patrolPersonName: '陳保全', patrolLineName: 'B 棟外圍', expectedCount: 5, checkedCount: 5, status: 'completed' }], { page: 1, pageSize: 100, total: 1 }));
      }
      return route.fulfill(ok([], { page: 1, pageSize: 1000, total: 0 }));
    });
    await loginAs(page, '/community/patrol');

    await expect(page.getByRole('cell', { name: '20:00 - 21:00' })).toBeVisible();
    for (const kind of ['class', 'line', 'point', 'person', 'management']) {
      expect(seen[kind].pageSize).toBe('1000');
    }
    expect(seen.task).toMatchObject({ pageSize: '100', date: taipeiToday() });
    expect(seen.statistic.pageSize).toBe('100');
    await expect(page.getByText('只顯示前 1 筆（共 130 筆）')).toBeVisible();
    await expect(page.getByRole('cell', { name: '2026-10-28 10:00' })).toBeVisible();
  });
});
