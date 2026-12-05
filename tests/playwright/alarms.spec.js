// Alarms (stage B-6, spec 13), backend mocked.
// Needs the dev server (npm run serve). Run: npx playwright test tests/playwright/alarms.spec.js
const { test, expect } = require('@playwright/test');

const API = 'http://localhost:5168/api/v1/admin';
const user = {
  userUid: 'u-admin', displayName: '王小明', account: 'wang01',
  staffRole: { id: 1, code: 'super_admin', name: '最高管理者', isSystem: true },
  permissions: ['alarm:view', 'alarm:edit', 'alarm:export', 'account:view', 'account:edit'],
  communityName: '晴空大地', baPortalUrl: 'https://ba.example/',
};
const guard = { ...user, userUid: 'u-guard', account: 'guard01', displayName: '陳保全', permissions: ['alarm:view', 'alarm:edit'], baPortalUrl: '' };

function ok(data, meta) {
  return { status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, message: '', data, meta }) };
}
function fail(status, message) {
  return { status, contentType: 'application/json', body: JSON.stringify({ success: false, error: { code: 'CONFLICT', message, details: [] } }) };
}

const point = { id: 12, pointCode: 'FA-B1-01', pointName: '消防受信總機', deviceName: 'B1 消防受信', category: '消防', location: 'B1 機房', area: 'B1' };
function alarm(id, extra) {
  return {
    id, level: 4, levelName: '災難', status: 'open', statusName: '未處理', resolution: null, resolutionName: null, message: '火警', value: null, unit: null,
    point, location: null, source: { id: 1, name: 'BA 系統（測試）' }, sourceEventId: `EV-${id}`, occurredAt: '2026-12-05T02:42:00Z',
    lastDetectedAt: '2026-12-05T02:42:00Z', recoveredAt: null, occurrences: 1, acknowledgedAt: null, acknowledgedBy: null, resolvedAt: null, resolvedBy: null,
    handlingNote: null, escalatedAt: null, createdAt: '2026-12-05T02:42:03Z', ...extra,
  };
}
const alarms = [
  alarm(40),
  alarm(39, { level: 3, levelName: '高', status: 'acknowledged', statusName: '已確認', message: '低水位', occurrences: 3, point: { ...point, id: 13, pointCode: 'WT-RF-01', pointName: '屋頂水塔液位' } }),
  alarm(38, { level: 2, levelName: '中', status: 'resolved', statusName: '已結案', resolution: 'auto', resolutionName: '自動恢復', message: '停止', point: { ...point, id: 14, pointCode: 'EF-B2-01', pointName: 'B2 排風機' } }),
];
// 10:42 Taiwan time today, so the banner shows just the time.
const todayAt1042 = `${new Date(Date.now() + 8 * 3600 * 1000).toISOString().slice(0, 10)}T02:42:00Z`;
function summary(extra) {
  return {
    unresolved: 2, open: 1, latestId: 40, byLevel: { 1: 0, 2: 0, 3: 1, 4: 1 },
    critical: [{ id: 40, level: 4, levelName: '災難', status: 'open', message: '火警', pointName: '消防受信總機', deviceName: 'B1 消防受信', location: 'B1 機房', occurredAt: todayAt1042 }],
    ...extra,
  };
}

async function loginAs(page, redirect, who) {
  const me = who || user;
  await page.route('**/config.js', (route) => route.fulfill({ status: 200, contentType: 'application/javascript', body: 'var config = { "host": "http://localhost:5168", "previewAuth": false };' }));
  await page.route(`${API}/auth/login`, (route) => route.fulfill(ok({ accessToken: 'a-1', expiresIn: 900, refreshToken: 'r-1', user: me })));
  await page.route(`${API}/auth/me`, (route) => route.fulfill(ok(me)));
  await page.goto(`/#/login?redirect=${redirect}`);
  await page.getByPlaceholder('帳號').fill(me.account);
  await page.getByPlaceholder('密碼').fill('secret123');
  await page.getByRole('button', { name: '登入' }).click();
}

test.describe('alarms', () => {
  test.beforeEach(async ({ page }) => {
    await page.route('http://localhost:5168/**', (route) => route.fulfill(ok([], { page: 1, pageSize: 20, total: 0 })));
  });

  test('header badge and home banner; a larger latestId flashes the badge', async ({ page }) => {
    let current = summary();
    await page.route(`${API}/alarms/summary`, (route) => route.fulfill(ok(current)));
    await page.route(`${API}/dashboard/summary`, (route) => route.fulfill(ok({ alarmsOpen: 2 })));
    await loginAs(page, '/');

    const badge = page.locator('[data-test="alarm-badge"]');
    await expect(badge).toContainText('2');
    await expect(badge).not.toHaveClass(/flashing/);
    const banner = page.locator('[data-test="alarm-banner"]');
    await expect(banner).toContainText('2 筆未結告警');
    await expect(banner).toContainText('L4 B1 機房 消防受信總機 火警（10:42）');
    await expect(page.getByRole('link', { name: '中央監控' })).toHaveAttribute('href', 'https://ba.example/');

    current = summary({ unresolved: 3, open: 2, latestId: 41 });
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    await expect(badge).toContainText('3');
    await expect(badge).toHaveClass(/flashing/);

    await badge.click();
    await expect(page).toHaveURL(/#\/alarms/);
    await expect(badge).not.toHaveClass(/flashing/);
  });

  test('events: filters, acknowledge, resolve needs a note, auto recovery label', async ({ page }) => {
    const queries = [];
    const posts = [];
    await page.route(`${API}/alarms/summary`, (route) => route.fulfill(ok(summary())));
    await page.route(`${API}/alarm-points/categories`, (route) => route.fulfill(ok(['消防', '給排水'])));
    await page.route(/\/api\/v1\/admin\/alarms(\?.*)?$/, (route) => {
      queries.push(new URL(route.request().url()).searchParams);
      return route.fulfill(ok(alarms, { page: 1, pageSize: 20, total: 3 }));
    });
    await page.route(/\/alarms\/\d+\/(acknowledge|resolve|notes)$/, (route) => {
      posts.push({ url: route.request().url(), body: route.request().postDataJSON() });
      if (route.request().url().endsWith('/40/acknowledge') && posts.length > 1) return route.fulfill(fail(409, '此告警已確認'));
      return route.fulfill(ok(alarms[0]));
    });
    await page.route(`${API}/alarms/39`, (route) => route.fulfill(ok({ ...alarms[1], logs: [
      { action: 'created', actionName: '發生', note: null, by: null, at: '2026-12-05T02:42:03Z' },
      { action: 'acknowledged', actionName: '確認', note: '已派人前往', by: { userUid: 'u', displayName: '陳保全' }, at: '2026-12-05T02:45:10Z' },
    ] })));
    await loginAs(page, '/alarms');

    await expect(page.locator('tr[data-alarm-id="40"]')).toContainText('未處理');
    await expect(page.locator('tr[data-alarm-id="38"]')).toContainText('自動恢復');
    expect(queries[0].get('status')).toBe('unresolved');

    await page.getByLabel('等級').selectOption('3,4');
    await expect.poll(() => queries.length).toBeGreaterThan(1);
    expect(queries[queries.length - 1].get('level')).toBe('3,4');

    await page.locator('tr[data-alarm-id="40"]').getByRole('button', { name: '確認' }).click();
    await expect.poll(() => posts.length).toBe(1);
    expect(posts[0].url).toMatch(/\/alarms\/40\/acknowledge$/);

    await page.locator('tr[data-alarm-id="39"]').getByRole('button', { name: '結案…' }).click();
    const modal = page.locator('.modal.show');
    await expect(modal.locator('[data-test="alarm-logs"]')).toContainText('已派人前往');
    await expect(page).toHaveURL(/id=39/);
    await modal.getByRole('button', { name: '結案' }).click();
    await expect(modal).toContainText('結案請填寫處理備註');
    await modal.getByLabel('處理備註').fill('誤報，已復歸');
    await modal.getByRole('button', { name: '結案' }).click();
    await expect.poll(() => posts.length).toBe(2);
    expect(posts[1]).toEqual({ url: `${API}/alarms/39/resolve`, body: { note: '誤報，已復歸' } });
  });

  test('manual entry needs a point or a location', async ({ page }) => {
    let created = null;
    await page.route(`${API}/alarms/summary`, (route) => route.fulfill(ok(summary())));
    await page.route(/\/alarm-points(\?.*)?$/, (route) => route.fulfill(ok([{ ...point, source: null, alertsEnabled: true }], { page: 1, pageSize: 50, total: 1 })));
    await page.route(/\/api\/v1\/admin\/alarms(\?.*)?$/, (route) => {
      if (route.request().method() === 'POST') {
        created = route.request().postDataJSON();
        return route.fulfill(ok(alarm(41, { level: 3, message: created.message, point: null, location: created.location, source: null })));
      }
      return route.fulfill(ok([], { page: 1, pageSize: 20, total: 0 }));
    });
    await page.route(`${API}/alarms/41`, (route) => route.fulfill(ok({ ...alarm(41, { point: null, location: 'B2 車道', source: null }), logs: [] })));
    await loginAs(page, '/alarms', guard);
    await expect(page.getByRole('tab', { name: '來源與金鑰' })).toHaveCount(0);

    await page.getByRole('button', { name: '+ 人工登錄' }).click();
    const modal = page.locator('.modal.show');
    await modal.getByLabel('訊息').fill('地下室積水');
    await modal.getByRole('button', { name: '登錄' }).click();
    await expect(modal).toContainText('請選擇點位或輸入位置');
    expect(created).toBeNull();

    await modal.getByLabel('位置').fill('B2 車道');
    await modal.getByLabel('備註').fill('巡邏發現');
    await modal.getByRole('button', { name: '登錄' }).click();
    await expect.poll(() => created).not.toBeNull();
    expect(created).toMatchObject({ level: 3, message: '地下室積水', pointId: null, location: 'B2 車道', note: '巡邏發現' });
    expect(Date.parse(created.occurredAt)).toBeLessThanOrEqual(Date.now());
    await expect(page.locator('.modal.show')).toContainText('告警 #41');
  });

  test('points: turning alerts off asks first and patches only that field', async ({ page }) => {
    const patches = [];
    await page.route(`${API}/alarms/summary`, (route) => route.fulfill(ok(summary())));
    await page.route(/\/alarm-points(\?.*)?$/, (route) => route.fulfill(ok([{ ...point, source: { id: 1, name: 'BA 系統（測試）' }, alertsEnabled: true, unresolvedCount: 1, lastAlarmAt: '2026-12-05T02:42:00Z' }], { page: 1, pageSize: 20, total: 1 })));
    await page.route(`${API}/alarm-points/12`, (route) => {
      patches.push(route.request().postDataJSON());
      return route.fulfill(ok({ ...point, alertsEnabled: false, unresolvedCount: 1 }));
    });
    await loginAs(page, '/alarms?tab=points');

    const row = page.locator('tr[data-point-id="12"]');
    await expect(row).toContainText('BA 系統（測試）');
    page.once('dialog', (dialog) => dialog.dismiss());
    await row.locator('label', { hasText: '開' }).click();
    await expect(row.locator('input[type=checkbox]')).toBeChecked();
    expect(patches).toEqual([]);

    page.once('dialog', (dialog) => dialog.accept());
    await row.locator('label', { hasText: '開' }).click();
    await expect(row).toContainText('關');
    expect(patches).toEqual([{ alertsEnabled: false }]);

    await row.getByRole('button', { name: '編輯' }).click();
    const modal = page.locator('.modal.show');
    await expect(modal.getByLabel('點位代碼')).toBeDisabled();
    await modal.getByLabel('位置').fill('B1 消防機房');
    await modal.getByRole('button', { name: '儲存' }).click();
    await expect.poll(() => patches.length).toBe(2);
    expect(patches[1]).toEqual({ location: 'B1 消防機房' });
  });

  test('sources: new source and rotate show the secret once', async ({ page }) => {
    const source = { id: 1, name: 'BA 系統（測試）', apiKeyId: 'ak_test', allowedIps: [], isActive: true, pointCount: 4, lastReceivedAt: null, lastRejectedAt: '2026-12-05T01:00:00Z', lastRejectedReason: '簽章錯誤', secretRotatedAt: '2026-11-09T02:00:00Z', createdAt: '2026-11-09T02:00:00Z' };
    let created = null;
    let rotated = 0;
    await page.route(`${API}/alarms/summary`, (route) => route.fulfill(ok(summary())));
    await page.route(`${API}/alarm-sources`, (route) => {
      if (route.request().method() === 'POST') {
        created = route.request().postDataJSON();
        return route.fulfill(ok({ ...source, id: 2, name: created.name, apiKeyId: 'ak_new', allowedIps: created.allowedIps, secret: 'NEW-SECRET-43' }));
      }
      return route.fulfill(ok([source]));
    });
    await page.route(`${API}/alarm-sources/1/rotate-secret`, (route) => {
      rotated += 1;
      return route.fulfill(ok({ ...source, secret: 'ROTATED-SECRET' }));
    });
    await loginAs(page, '/alarms?tab=sources');

    const row = page.locator('tr[data-source-id="1"]');
    await expect(row).toContainText('ak_test');
    await expect(row).toContainText('簽章錯誤');

    await page.getByRole('button', { name: '+ 新增來源' }).click();
    let modal = page.locator('.modal.show');
    await modal.getByLabel('來源名稱').fill('ZZF 測試來源');
    await modal.getByLabel('IP 白名單').fill('10.0.0.0/24\nbad-ip');
    await modal.getByRole('button', { name: '儲存' }).click();
    await expect(modal).toContainText('「bad-ip」不是正確的 IP 或 CIDR');
    await modal.getByLabel('IP 白名單').fill('10.0.0.0/24');
    await modal.getByRole('button', { name: '儲存' }).click();
    modal = page.locator('.modal.show');
    await expect(modal.getByLabel('密鑰')).toHaveValue('NEW-SECRET-43');
    expect(created).toEqual({ name: 'ZZF 測試來源', allowedIps: ['10.0.0.0/24'] });
    await modal.getByRole('button', { name: '我已複製，關閉' }).click();
    await expect(page.locator('.modal.show')).toHaveCount(0);

    page.once('dialog', (dialog) => dialog.dismiss());
    await row.getByRole('button', { name: '重產金鑰' }).click();
    expect(rotated).toBe(0);
    page.once('dialog', (dialog) => dialog.accept());
    await row.getByRole('button', { name: '重產金鑰' }).click();
    await expect(page.locator('.modal.show').getByLabel('密鑰')).toHaveValue('ROTATED-SECRET');
    expect(rotated).toBe(1);
  });
});
