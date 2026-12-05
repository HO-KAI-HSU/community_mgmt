// Visitors and feedback (stage C-1, spec 14), backend mocked.
// Needs the dev server (npm run serve). Run: npx playwright test tests/playwright/visitors-feedback.spec.js
const { test, expect } = require('@playwright/test');

const API = 'http://localhost:5168/api/v1/admin';
const user = {
  userUid: 'u-admin', displayName: '王小明', account: 'wang01',
  staffRole: { id: 1, code: 'super_admin', name: '最高管理者', isSystem: true },
  permissions: ['visitor:view', 'visitor:edit', 'visitor:export', 'feedback:view', 'feedback:edit', 'feedback:export'],
  communityName: '晴空大地',
};

function ok(data, meta) {
  return { status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, message: '', data, meta }) };
}

function taipeiToday() {
  return new Date(Date.now() + 8 * 3600 * 1000).toISOString().slice(0, 10);
}

function visitor(uid, extra) {
  return {
    visitorUid: uid, source: 'desk', sourceName: '櫃台登記', status: 'arrived', statusName: '在場',
    household: { householdUid: 'A-12F-1', label: 'A 棟 12F-1' }, visitorName: '林先生', phone: '0912345678', peopleCount: 2,
    purposeType: 'visit', purposeName: '親友', reason: null, expectedDate: taipeiToday(), expectedTime: null,
    arrivedAt: new Date(Date.now() - 3600 * 1000).toISOString(), leftAt: null, idType: 'national_id', idTypeName: '身分證', idLast4: '1234',
    accessCardNo: 'V-08', photo: null, note: null, bookedBy: null, arrivedBy: null, leftBy: null, createdAt: new Date().toISOString(), ...extra,
  };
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

test.describe('visitors', () => {
  test.beforeEach(async ({ page }) => {
    await page.route('http://localhost:5168/**', (route) => route.fulfill(ok([], { page: 1, pageSize: 20, total: 0 })));
    await page.route(`${API}/visitors/counts`, (route) => route.fulfill(ok({ onSite: 1, onSitePeople: 2, todayBooked: 1, todayArrived: 3 })));
  });

  test('on site: counts, leave reminds about the access card', async ({ page }) => {
    const queries = [];
    let left = null;
    await page.route(/\/api\/v1\/admin\/visitors(\?.*)?$/, (route) => {
      queries.push(Object.fromEntries(new URL(route.request().url()).searchParams));
      return route.fulfill(ok([visitor('v1')], { page: 1, pageSize: 20, total: 1 }));
    });
    await page.route(`${API}/visitors/v1/leave`, (route) => {
      left = route.request().postDataJSON();
      return route.fulfill(ok(visitor('v1', { status: 'left' })));
    });
    await loginAs(page, '/visitors');

    await expect(page.locator('[data-test="visitor-counts"]')).toContainText('在場 1 組、2 人');
    await expect(page.getByRole('tab', { name: /在場/ })).toContainText('1');
    await expect(page.locator('tr[data-visitor="v1"]')).toContainText('A 棟 12F-1');
    expect(queries[0]).toMatchObject({ status: 'arrived' });
    expect(queries[0].date).toBeUndefined();

    let message = '';
    page.once('dialog', (dialog) => { message = dialog.message(); dialog.accept(); });
    await page.locator('tr[data-visitor="v1"]').getByRole('button', { name: '離開' }).click();
    await expect.poll(() => left).not.toBeNull();
    expect(message).toContain('請收回門禁卡 V-08');

    await page.getByRole('tab', { name: /今日預約/ }).click();
    await expect.poll(() => queries[queries.length - 1]).toMatchObject({ status: 'booked', date: taipeiToday() });
  });

  test('desk check-in offers the household booking and arrives it instead of creating', async ({ page }) => {
    const booking = visitor('b1', { status: 'booked', statusName: '已預約', source: 'resident_booking', visitorName: '張小姐', peopleCount: 1, expectedTime: '14:00', arrivedAt: null, idType: null, idLast4: null, accessCardNo: null });
    let arrived = null;
    let created = null;
    await page.route(/\/api\/v1\/admin\/visitors(\?.*)?$/, (route) => {
      if (route.request().method() === 'POST') {
        created = route.request().postDataJSON();
        return route.fulfill(ok(visitor('v9')));
      }
      const params = new URL(route.request().url()).searchParams;
      if (params.get('householdUid') === 'A-12F-1' && params.get('status') === 'booked') return route.fulfill(ok([booking], { total: 1 }));
      return route.fulfill(ok([], { total: 0 }));
    });
    await page.route(/\/households\/options/, (route) => route.fulfill(ok([{ householdUid: 'A-12F-1', label: 'A 棟 12F-1', building: 'A' }])));
    await page.route(`${API}/visitors/b1/arrive`, (route) => {
      arrived = route.request().postDataJSON();
      return route.fulfill(ok({ ...booking, status: 'arrived' }));
    });
    await loginAs(page, '/visitors');

    await page.getByRole('button', { name: '+ 櫃台登記' }).click();
    const modal = page.locator('.modal.show');
    await modal.getByLabel('證件類型').selectOption('passport');
    await modal.getByLabel('證件後 4 碼').fill('A123');
    await modal.getByLabel('拜訪對象').fill('A12F');
    await modal.getByRole('button', { name: '搜尋' }).click();
    await expect(modal.locator('[data-test="booking-hint"]')).toContainText('張小姐 1 人，14:00');
    await modal.getByRole('button', { name: '帶入' }).click();
    await expect(modal.locator('[data-test="arrive-summary"]')).toContainText('張小姐');
    await expect(modal.getByLabel('證件後 4 碼')).toHaveValue('A123');
    await modal.getByLabel('換證門禁卡號').fill('V-10');
    await modal.getByRole('button', { name: '確認抵達' }).click();
    await expect.poll(() => arrived).not.toBeNull();
    expect(arrived).toEqual({ peopleCount: 1, notifyResident: true, idType: 'passport', idLast4: 'A123', accessCardNo: 'V-10' });
    expect(created).toBeNull();
  });

  test('desk check-in without a household; history can undo today\'s leave', async ({ page }) => {
    let created = null;
    let undone = false;
    const leftToday = visitor('v2', { status: 'left', statusName: '已離開', leftAt: new Date().toISOString() });
    const leftOld = visitor('v3', { status: 'left', statusName: '已離開', expectedDate: '2026-01-02', leftAt: '2026-01-02T03:00:00Z' });
    const queries = [];
    await page.route(/\/api\/v1\/admin\/visitors(\?.*)?$/, (route) => {
      if (route.request().method() === 'POST') {
        created = route.request().postDataJSON();
        return route.fulfill(ok(visitor('v9', { household: null })));
      }
      queries.push(Object.fromEntries(new URL(route.request().url()).searchParams));
      return route.fulfill(ok([leftToday, leftOld], { total: 2 }));
    });
    await page.route(`${API}/visitors/v2/undo-leave`, (route) => {
      undone = true;
      return route.fulfill(ok(visitor('v2')));
    });
    await loginAs(page, '/visitors?tab=history');

    await expect(page.locator('tr[data-visitor="v2"]')).toBeVisible();
    const last = queries[queries.length - 1];
    expect(last.from).toBeTruthy();
    expect(last.to).toBe(taipeiToday());
    expect(last.status).toBeUndefined();
    await expect(page.locator('tr[data-visitor="v3"]').getByRole('button', { name: '還原在場' })).toHaveCount(0);
    page.once('dialog', (dialog) => dialog.accept());
    await page.locator('tr[data-visitor="v2"]').getByRole('button', { name: '還原在場' }).click();
    await expect.poll(() => undone).toBe(true);

    await page.getByRole('button', { name: '+ 櫃台登記' }).click();
    const modal = page.locator('.modal.show');
    await expect(modal.getByLabel('通知住戶（無特定對象時不通知）')).toBeDisabled();
    await modal.getByLabel('訪客姓名').fill('永大機電');
    await modal.locator('#vf-purpose').selectOption('vendor');
    await modal.getByLabel('事由說明').fill('電梯保養');
    await modal.getByLabel('證件後 4 碼').fill('12');
    await modal.getByRole('button', { name: '登記在場' }).click();
    await expect(modal).toContainText('證件號碼請輸入後 4 碼');
    await modal.getByLabel('證件後 4 碼').fill('');
    await modal.getByLabel('證件類型').selectOption('');
    await modal.getByRole('button', { name: '登記在場' }).click();
    await expect.poll(() => created).not.toBeNull();
    expect(created).toMatchObject({ householdUid: null, visitorName: '永大機電', peopleCount: 1, purposeType: 'vendor', reason: '電梯保養', idType: null, idLast4: null, notifyResident: false });
  });
});

test.describe('feedback', () => {
  const detail = {
    feedbackUid: 'f1', no: 128, category: 'suggestion', categoryName: '建議', status: 'in_progress', statusName: '處理中',
    household: { householdUid: 'A-12F-1', label: 'A 棟 12F-1' }, submitter: { userUid: 'r1', displayName: '王小美' },
    excerpt: '健身房跑步機異音', photoCount: 0, replyCount: 1, awaitingReply: true, lastMessageAt: '2026-10-26T01:30:00Z',
    isImprovement: false, createdAt: '2026-10-25T13:10:00Z', firstRepliedAt: '2026-10-26T01:30:00Z', resolvedAt: null, closedAt: null,
    content: '健身房跑步機異音', photos: [],
    messages: [
      { id: 0, authorType: 'resident', author: { userUid: 'r1', displayName: '王小美' }, content: '健身房跑步機異音', photos: [], createdAt: '2026-10-25T13:10:00Z' },
      { id: 502, authorType: 'staff', author: { displayName: '管理室' }, staffName: '李櫃台', content: '已通知廠商，週三檢修。', photos: [], createdAt: '2026-10-26T01:30:00Z' },
      { id: 503, authorType: 'internal', author: { displayName: '內部' }, content: '不該顯示', photos: [], createdAt: '2026-10-26T02:00:00Z' },
    ],
  };

  test.beforeEach(async ({ page }) => {
    await page.route('http://localhost:5168/**', (route) => route.fulfill(ok([], { page: 1, pageSize: 20, total: 0 })));
  });

  test('list from the home card, conversation, reply and resolve, improvement only when resolved', async ({ page }) => {
    const queries = [];
    let reply = null;
    const patches = [];
    let current = { ...detail };
    await page.route(/\/api\/v1\/admin\/feedback(\?.*)?$/, (route) => {
      queries.push(Object.fromEntries(new URL(route.request().url()).searchParams));
      return route.fulfill(ok([current], { total: 1 }));
    });
    await page.route(`${API}/feedback/f1`, (route) => {
      if (route.request().method() === 'PATCH') {
        patches.push(route.request().postDataJSON());
        current = { ...current, ...patches[patches.length - 1] };
      }
      return route.fulfill(ok(current));
    });
    await page.route(`${API}/feedback/f1/replies`, (route) => {
      reply = route.request().postData();
      current = { ...current, status: 'resolved', statusName: '已解決', awaitingReply: false };
      return route.fulfill(ok(current));
    });
    await loginAs(page, '/feedback?awaitingReply=true');

    await expect.poll(() => queries[0]).toMatchObject({ status: 'unresolved', awaitingReply: 'true' });
    await expect(page.getByLabel('只看未回覆')).toBeChecked();
    const row = page.locator('[data-feedback="f1"]');
    await expect(row).toContainText('#128');
    await expect(row).toContainText('未回覆');
    await row.click();
    await expect(page).toHaveURL(/uid=f1/);

    const messages = page.locator('[data-test="feedback-messages"]');
    await expect(messages).toContainText('已通知廠商，週三檢修。');
    await expect(messages).toContainText('管理室（李櫃台）');
    await expect(messages).not.toContainText('不該顯示');
    await expect(page.getByLabel('列入年度改進')).toBeDisabled();

    await page.getByRole('button', { name: '送出' }).click();
    await expect(page.getByText('請輸入回覆內容或附上照片')).toBeVisible();
    await page.getByLabel('回覆內容').fill('週三已修好，請再試用。');
    await page.getByRole('button', { name: '回覆並標為已解決' }).click();
    await expect.poll(() => reply).not.toBeNull();
    expect(reply).toContain('週三已修好，請再試用。');
    expect(reply).toMatch(/name="resolve"\r\n\r\ntrue/);
    await expect(page.getByLabel('列入年度改進')).toBeEnabled();
    await page.locator('label[for="fb-improve"]').click();
    await expect.poll(() => patches).toEqual([{ isImprovement: true }]);
  });

  test('closed feedback: no reply box until reopened', async ({ page }) => {
    let current = { ...detail, status: 'closed', statusName: '已結案', awaitingReply: false, isImprovement: true };
    const patches = [];
    await page.route(/\/api\/v1\/admin\/feedback(\?.*)?$/, (route) => route.fulfill(ok([current], { total: 1 })));
    await page.route(`${API}/feedback/f1`, (route) => {
      if (route.request().method() === 'PATCH') {
        patches.push(route.request().postDataJSON());
        current = { ...current, status: 'in_progress', statusName: '處理中', isImprovement: false };
      }
      return route.fulfill(ok(current));
    });
    await loginAs(page, '/feedback?uid=f1');

    await expect(page.getByText('已結案的意見不能回覆')).toBeVisible();
    await expect(page.getByLabel('回覆內容')).toHaveCount(0);
    page.once('dialog', (dialog) => dialog.accept());
    await page.getByLabel('狀態', { exact: true }).last().selectOption('in_progress');
    await expect.poll(() => patches).toEqual([{ status: 'in_progress' }]);
    await expect(page.getByLabel('回覆內容')).toBeVisible();
    await expect(page.getByLabel('列入年度改進')).not.toBeChecked();
  });

  test('yearly stats and home cards', async ({ page }) => {
    const months = Array.from({ length: 12 }, (_, i) => ({ month: i + 1, total: i === 0 ? 12 : 0, byCategory: { suggestion: i === 0 ? 4 : 0, repair: i === 0 ? 5 : 0, complaint: i === 0 ? 2 : 0, other: i === 0 ? 1 : 0 }, resolved: i === 0 ? 10 : 0, improvements: i === 0 ? 2 : 0, avgFirstReplyHours: i === 0 ? 18.5 : null }));
    await page.route(/\/feedback\/stats/, (route) => route.fulfill(ok({ year: 2026, months, total: { ...months[0] } })));
    await page.route(`${API}/dashboard/summary`, (route) => route.fulfill(ok({ visitorsOnSite: 4, feedbackAwaitingReply: 2 })));
    await loginAs(page, '/');
    await expect(page.getByRole('link', { name: /意見反映未回覆\s*2/ })).toHaveAttribute('href', '#/feedback?awaitingReply=true');
    await expect(page.getByRole('link', { name: /目前訪客\s*4/ })).toHaveAttribute('href', '#/visitors');

    await page.goto('/#/feedback/stats');
    await expect(page.locator('[data-test="stats-total"]')).toContainText('住戶抱怨 2 件');
    await expect(page.locator('[data-test="stats-total"]')).toContainText('平均第一次回覆 18.5 小時');
    await expect(page.locator('tbody tr')).toHaveCount(12);
  });
});
