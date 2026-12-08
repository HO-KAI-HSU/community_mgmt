// KPI, signage, patrol reports and retention (stage C-4, spec 18), backend mocked.
// Needs the dev server (npm run serve). Run: npx playwright test tests/playwright/kpi-signage.spec.js
const { test, expect } = require('@playwright/test');

const API = 'http://localhost:5168/api/v1/admin';
const user = {
  userUid: 'u-admin', displayName: '王小明', account: 'wang01',
  staffRole: { id: 1, code: 'super_admin', name: '最高管理者', isSystem: true },
  permissions: ['report:view', 'report:export', 'account:view', 'account:edit', 'patrol:view', 'patrol:edit', 'patrol:export'],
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

function trend(base) {
  return Array.from({ length: 12 }, (_, i) => ({ label: `2026-${String(i + 1).padStart(2, '0')}`, value: i === 3 ? null : base + i * 0.1 }));
}

test.describe('C-4', () => {
  test.beforeEach(async ({ page }) => {
    await page.route('http://localhost:5168/**', (route) => route.fulfill(ok([], { page: 1, pageSize: 20, total: 0 })));
  });

  test('KPI cards: delta coloured by betterWhen, sparkline, table view, year mode', async ({ page }) => {
    const queries = [];
    await page.route(/\/api\/v1\/admin\/kpi/, (route) => {
      queries.push(query(route));
      return route.fulfill(ok({
        period: 'month', label: '2026-12', from: '2026-12-01', to: '2026-12-31',
        cards: [
          { key: 'patrolCompletion', name: '巡邏完成率', value: 96.2, previousValue: 95.4, unit: '%', numerator: 1520, denominator: 1580, sampleCount: null, betterWhen: 'higher', trend: trend(95) },
          { key: 'alarmResponseMinutes', name: '告警平均處理時間', value: 50, previousValue: 42, unit: '分', numerator: null, denominator: null, sampleCount: 37, betterWhen: 'lower', trend: trend(40) },
        ],
        others: { complaints: 3, improvements: 1, staffAnomalies: { missingIn: 1, missingOut: 2, late: 4, expiredPatrolTasks: 0 }, unresolvedAlarms: { 1: 0, 2: 1, 3: 1, 4: 0 }, visitorsOnSite: 2, logisticsUnclaimed: 12, logisticsOverdue: 3, repairCostRate: 4.2 },
      }));
    });
    await loginAs(page, '/reports/kpi');

    const patrol = page.locator('[data-kpi="patrolCompletion"]');
    await expect(patrol).toContainText('96.2%');
    await expect(patrol.locator('[data-test="kpi-delta"]')).toHaveClass(/good/);
    await expect(patrol).toContainText('+0.8 個百分點');
    await expect(patrol).toContainText('1520 / 1580');
    const alarm = page.locator('[data-kpi="alarmResponseMinutes"]');
    await expect(alarm.locator('[data-test="kpi-delta"]')).toHaveClass(/bad/);
    await expect(alarm).toContainText('依 37 件計算');
    await expect(alarm.locator('polyline')).toHaveCount(2); // the null month breaks the line
    await expect(page.locator('[data-test="kpi-others"]')).toContainText('未打下班 2');

    await page.getByRole('button', { name: '以表格檢視趨勢' }).click();
    await expect(page.locator('[data-test="kpi-trend-table"] tbody tr')).toHaveCount(12);

    await page.getByRole('button', { name: '年', exact: true }).click();
    await expect.poll(() => queries[queries.length - 1]).toMatchObject({ period: 'year' });
    await expect(patrol).toContainText('較去年');
  });

  test('signage: create shows the URL once, preview renders content, rotate asks first', async ({ page }) => {
    let created = null;
    let rotated = 0;
    const signage = { id: 1, name: 'A 棟大廳', showAnnouncements: true, showCalendar: true, slideSeconds: 15, isActive: true, lastSeenAt: new Date(Date.now() - 2 * 3600e3).toISOString(), codeRotatedAt: null, createdAt: null };
    await page.route(`${API}/signages`, (route) => {
      if (route.request().method() === 'POST') {
        created = route.request().postDataJSON();
        return route.fulfill(ok({ ...signage, id: 2, name: created.name, code: 'abc', url: 'https://public.example/s/abc' }));
      }
      return route.fulfill(ok([signage]));
    });
    await page.route(`${API}/signages/1/rotate-code`, (route) => {
      rotated += 1;
      return route.fulfill(ok({ ...signage, code: 'new', url: 'https://public.example/s/new' }));
    });
    await page.route(`${API}/signages/1/preview`, (route) => route.fulfill(ok({
      communityName: '晴空大地', signageName: 'A 棟大廳', slideSeconds: 15, serverTime: new Date().toISOString(), refreshSeconds: 300,
      announcements: [{ title: '12/10 地下室停水公告', category: '停水電', isPinned: true, summary: '因水塔清洗停水', imageUrl: null, startDate: '2026-12-05' }],
      calendar: [{ date: '2026-12-24', endDate: '2026-12-26', allDay: true, time: null, title: '耶誕佈置', category: '活動', location: '中庭' }],
    })));
    await loginAs(page, '/system/signages');

    const row = page.locator('tr[data-signage="1"]');
    await expect(row).toContainText('離線超過 1 小時');

    await page.getByRole('button', { name: '+ 新增看板' }).click();
    let modal = page.locator('.modal.show');
    await modal.getByLabel('名稱').fill('B 棟大廳');
    // AdminLTE hides the custom checkbox inputs; click their labels.
    await modal.locator('label[for="sg-ann"]').click();
    await modal.locator('label[for="sg-cal"]').click();
    await modal.getByRole('button', { name: '儲存' }).click();
    await expect(modal).toContainText('公告與行事曆至少顯示一項');
    await modal.locator('label[for="sg-ann"]').click();
    await modal.getByRole('button', { name: '儲存' }).click();
    modal = page.locator('.modal.show');
    await expect(modal.getByLabel('看板網址')).toHaveValue('https://public.example/s/abc');
    expect(created).toEqual({ name: 'B 棟大廳', showAnnouncements: true, showCalendar: false, slideSeconds: 15 });
    await modal.getByRole('button', { name: '我已複製，關閉' }).click();

    await row.getByRole('button', { name: '預覽' }).click();
    const display = page.locator('[data-test="signage-display"]');
    await expect(display).toContainText('12/10 地下室停水公告');
    await expect(display).toContainText('12/24～12/26 全天');
    await page.locator('.modal.show .close').click();

    page.once('dialog', (dialog) => dialog.dismiss());
    await row.getByRole('button', { name: '重產網址' }).click();
    expect(rotated).toBe(0);
    page.once('dialog', (dialog) => dialog.accept());
    await row.getByRole('button', { name: '重產網址' }).click();
    await expect(page.locator('.modal.show').getByLabel('看板網址')).toHaveValue('https://public.example/s/new');
  });

  test('patrol reports: task completion, drill into check-ins, handle an issue', async ({ page }) => {
    const queries = [];
    let patched = null;
    await page.route(/\/patrol\/tasks\/summary/, (route) => {
      queries.push({ kind: 'tasks', ...query(route) });
      return route.fulfill(ok([{ taskId: 501, patrolDate: '2026-12-05', class: { id: 2, name: '夜班' }, line: { id: 4, name: '夜間 A 線' }, taskSeq: 1, person: { name: '陳保全' }, status: 'expired', statusName: '已逾期', window: null, totalCount: 5, doneCount: 3, lateCount: 1, issueCount: 1 }], { total: 1 }));
    });
    await page.route(/\/patrol\/records/, (route) => {
      queries.push({ kind: 'records', ...query(route) });
      return route.fulfill(ok([{ checkinId: 8812, checkinTime: '2026-12-05T14:32:00Z', person: { name: '陳保全' }, line: { name: '夜間 A 線' }, point: { name: 'B1 消防受信總機旁' }, late: true, comment: '門未關好', photos: [] }], { total: 1 }));
    });
    await page.route(/\/patrol\/issues(\?.*)?$/, (route) => {
      queries.push({ kind: 'issues', ...query(route) });
      return route.fulfill(ok([{ id: 77, patrolDate: '2026-12-05', person: { name: '陳保全' }, point: null, description: '後門門禁故障', status: 'open', statusName: '待處理', handledBy: null, handledAt: null, handlingNote: null, photos: [] }], { total: 1 }));
    });
    await page.route(`${API}/patrol/issues/77`, (route) => {
      patched = route.request().postDataJSON();
      return route.fulfill(ok({}));
    });
    await loginAs(page, '/community/patrol');

    const task = page.locator('tr[data-task="501"]');
    await expect(task).toContainText('3/5');
    await expect(task).toContainText('已逾期');
    expect(queries.find((q) => q.kind === 'tasks').from).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    await task.getByRole('button', { name: '打卡明細' }).click();
    await expect.poll(() => queries[queries.length - 1]).toMatchObject({ kind: 'records', taskId: '501' });
    await expect(page.locator('tr[data-checkin="8812"]')).toContainText('逾時');

    await page.getByRole('tab', { name: '問題回報' }).click();
    await expect(page.locator('tr[data-issue="77"]')).toContainText('後門門禁故障');
    await page.locator('tr[data-issue="77"]').getByRole('button', { name: '處理' }).click();
    const modal = page.locator('.modal.show');
    await modal.getByLabel('狀態').selectOption('resolved');
    await modal.getByLabel('處理備註').fill('已請廠商維修');
    await modal.getByRole('button', { name: '儲存' }).click();
    await expect.poll(() => patched).toEqual({ status: 'resolved', note: '已請廠商維修' });
  });

  test('retention: preview the count before shortening, then save the whole list', async ({ page }) => {
    let saved = null;
    await page.route(`${API}/retention-policies`, (route) => {
      if (route.request().method() === 'PUT') {
        saved = route.request().postDataJSON();
        return route.fulfill(ok([]));
      }
      return route.fulfill(ok([
        { key: 'visitor_personal', name: '訪客個資（電話、證件後 4 碼、門禁卡號、照片）', years: 3, minYears: 1, action: '清除欄位', pendingCount: 12, lastRunAt: '2026-12-06T19:00:00Z', lastPurgedCount: 3 },
        { key: 'audit_log', name: '稽核紀錄', years: 5, minYears: 3, action: '刪除紀錄', pendingCount: 0, lastRunAt: null, lastPurgedCount: 0 },
        { key: 'expired_codes', name: '過期代碼', years: 0, minYears: 0, action: '刪除紀錄', pendingCount: 4, lastRunAt: null, lastPurgedCount: 0 },
      ]));
    });
    await page.route(/\/retention-policies\/preview/, (route) => route.fulfill(ok({ key: 'visitor_personal', years: 2, pendingCount: 340 })));
    await loginAs(page, '/system/retention');

    await page.getByLabel('稽核紀錄保存年限').fill('2');
    await page.getByLabel('稽核紀錄保存年限').blur();
    await expect(page.getByText('請輸入 3～10 年')).toBeVisible();
    await page.getByLabel('稽核紀錄保存年限').fill('5');
    await page.getByLabel('稽核紀錄保存年限').blur();

    const visitor = page.getByLabel('訪客個資（電話、證件後 4 碼、門禁卡號、照片）保存年限');
    await visitor.fill('2');
    await visitor.blur();
    await expect(page.locator('[data-test="retention-preview"]')).toContainText('改成 2 年：340 筆');
    page.once('dialog', (dialog) => dialog.accept());
    await page.getByRole('button', { name: '儲存' }).click();
    await expect.poll(() => saved).toEqual([{ key: 'visitor_personal', years: 2 }, { key: 'audit_log', years: 5 }]);
  });
});
