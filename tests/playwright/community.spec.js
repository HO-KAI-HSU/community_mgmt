// Announcements, calendar, push messages and rule types (stage A batch 3), backend mocked.
// Needs the dev server (npm run serve). Run: npx playwright test tests/playwright/community.spec.js
const { test, expect } = require('@playwright/test');

const API = 'http://localhost:5168/api/v1/admin';
const tinyPng = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9WnW0tQAAAAASUVORK5CYII=', 'base64');

const user = {
  userUid: 'u-admin',
  displayName: '王小明',
  account: 'wang01',
  staffRole: { id: 2, code: 'manager', name: '一般管理者', isSystem: true },
  permissions: ['announcement:view', 'announcement:edit', 'calendar:view', 'calendar:edit', 'rule:view', 'rule:edit'],
  communityName: '晴空大地',
};

function ok(data, meta) {
  return { status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, message: '', data, meta }) };
}

function taipeiToday() {
  const d = new Date(Date.now() + 8 * 3600 * 1000);
  return d.toISOString().slice(0, 10);
}

async function loginAs(page, redirect) {
  await page.route('**/config.js', (route) =>
    route.fulfill({ status: 200, contentType: 'application/javascript', body: 'var config = { "host": "http://localhost:5168", "previewAuth": false };' })
  );
  await page.route(`${API}/auth/login`, (route) => route.fulfill(ok({ accessToken: 'a-1', expiresIn: 900, refreshToken: 'r-1', user })));
  await page.route(`${API}/auth/me`, (route) => route.fulfill(ok(user)));
  await page.route(`${API}/buildings`, (route) => route.fulfill(ok([{ building: 'A', householdCount: 120 }, { building: 'B', householdCount: 80 }])));
  await page.goto(`/#/login?redirect=${redirect}`);
  await page.getByPlaceholder('帳號').fill(user.account);
  await page.getByPlaceholder('密碼').fill('secret123');
  await page.getByRole('button', { name: '登入' }).click();
}

test.describe('community pages', () => {
  test.beforeEach(async ({ page }) => {
    // Anything not mocked below gets an empty success (registered first so later routes win).
    await page.route('http://localhost:5168/**', (route) => route.fulfill(ok([], { page: 1, pageSize: 20, total: 0 })));
  });

  test('announcement: create draft with images, then publish with push', async ({ page }) => {
    const today = taipeiToday();
    let created = null;
    let publishBody = null;
    let uploads = 0;
    let detail = null;

    await page.route(`${API}/announcements/files`, (route) => {
      uploads += 1;
      const body = route.request().postDataBuffer().toString('latin1');
      const kind = body.includes('name="kind"\r\n\r\nimage') ? 'image' : 'attachment';
      return route.fulfill(ok([{
        fileKey: `announcement/2026/10/${kind}-${uploads}.png`,
        fileName: `${kind}-${uploads}.png`,
        url: `/api/v1/admin/files/announcement/2026/10/${kind}-${uploads}.png?exp=1&sig=s${uploads}`,
        size: 70,
      }]));
    });
    await page.route(`${API}/announcements`, (route) => {
      if (route.request().method() !== 'POST') return route.fulfill(ok([], { page: 1, pageSize: 20, total: 0 }));
      created = route.request().postDataJSON();
      detail = {
        ...created, announcementUid: 'an-1', status: 'draft', isPublished: false, visitCount: 0, pushSentAt: null,
        images: created.images.map((f, i) => ({ ...f, url: `/api/v1/admin/files/${f.fileKey}?exp=2&sig=x`, seq: i + 1 })),
        attachments: [],
      };
      return route.fulfill(ok(detail));
    });
    await page.route(`${API}/announcements/an-1`, (route) => route.fulfill(ok(detail)));
    await page.route(`${API}/announcements/an-1/publish`, (route) => {
      publishBody = route.request().postDataJSON();
      detail = { ...detail, isPublished: true, status: 'active', pushSentAt: '2026-10-27T01:00:00Z' };
      return route.fulfill(ok(detail));
    });

    await loginAs(page, '/announcements/new');
    await page.locator('#ae-title').fill('11/3 停水公告');
    await page.getByLabel('類型').selectOption('outage');
    await page.locator('label[for="ae-aud-building"]').click();
    await page.getByLabel('棟別', { exact: true }).selectOption('A');
    await page.getByLabel('置頂').check({ force: true });

    const editor = page.getByRole('textbox', { name: '內文' });
    await editor.click();
    await page.keyboard.type('因水塔清洗，停水一天。');
    // insert an image into the content
    await page.locator('.rich-text-editor input[type=file]').setInputFiles({ name: 'inline.png', mimeType: 'image/png', buffer: tinyPng });
    await expect(editor.locator('img')).toHaveAttribute('src', /^http:\/\/localhost:5168\/api\/v1\/admin\/files\/announcement\/2026\/10\/image-1\.png/);
    // gallery image
    await page.locator('.form-group', { hasText: '圖片' }).locator('input[type=file]').last()
      .setInputFiles({ name: 'cover.png', mimeType: 'image/png', buffer: tinyPng });
    await expect(page.getByText('封面')).toBeVisible();

    await page.getByRole('button', { name: '存草稿' }).click();
    await expect(page).toHaveURL(/#\/announcements\/an-1$/);
    expect(created.title).toBe('11/3 停水公告');
    expect(created.type).toBe('outage');
    expect(created.startDate).toBe(today);
    expect(created.endDate).toBeUndefined();
    expect(created.audience).toBe('building');
    expect(created.audienceValue).toBe('A');
    expect(created.isPinned).toBe(true);
    expect(created.images).toEqual([{ fileKey: 'announcement/2026/10/image-2.png', fileName: 'image-2.png' }]);
    // content image src is sent back relative, with exp/sig
    expect(created.contentHtml).toContain('src="/api/v1/admin/files/announcement/2026/10/image-1.png?exp=1&amp;sig=s1"');
    expect(created.contentHtml).toContain('因水塔清洗');

    await page.getByRole('button', { name: '發佈' }).click();
    const dialog = page.locator('.modal.show');
    await expect(dialog).toContainText('是否推播通知住戶？');
    await expect(dialog).toContainText('A 棟住戶');
    await dialog.getByRole('button', { name: '上架並推播' }).click();
    expect(publishBody).toEqual({ push: true });
    await expect(page.getByRole('status')).toHaveText('已上架並推播');
    await expect(page.getByText('上架中')).toBeVisible();
  });

  test('announcement with a future start date can only be published without push', async ({ page }) => {
    const future = '2099-01-01';
    let publishBody = null;
    let detail = {
      announcementUid: 'an-2', type: 'event', title: '跨年活動', startDate: future, endDate: '2099-01-02', isPinned: false,
      isPublished: false, status: 'draft', audience: 'all', audienceValue: null, visitCount: 0, pushSentAt: null,
      contentHtml: '<p>活動<img src="/api/v1/admin/files/announcement/a.png?exp=9&amp;sig=z"></p>', images: [], attachments: [],
    };
    let patched = null;
    await page.route(`${API}/announcements/an-2`, (route) => {
      if (route.request().method() === 'PATCH') {
        patched = route.request().postDataJSON();
        detail = { ...detail, ...patched };
      }
      return route.fulfill(ok(detail));
    });
    await page.route(`${API}/announcements/an-2/publish`, (route) => {
      publishBody = route.request().postDataJSON();
      detail = { ...detail, isPublished: true, status: 'scheduled' };
      return route.fulfill(ok(detail));
    });
    await loginAs(page, '/announcements/an-2');

    // existing content images are shown from the API host
    await expect(page.getByRole('textbox', { name: '內文' }).locator('img')).toHaveAttribute('src', /^http:\/\/localhost:5168\/api\/v1\/admin\/files\/announcement\/a\.png/);
    // clearing the end date sends clearEndDate
    await page.getByLabel('下架日（留空表示不下架）').fill('');
    await page.getByRole('button', { name: '發佈' }).click();
    expect(patched.clearEndDate).toBe(true);
    expect(patched.endDate).toBeUndefined();
    expect(patched.contentHtml).toContain('src="/api/v1/admin/files/announcement/a.png?exp=9&amp;sig=z"');

    const dialog = page.locator('.modal.show');
    await expect(dialog).toContainText('上架日（2099-01-01）還沒到');
    await expect(dialog.getByRole('button', { name: '上架並推播' })).toHaveCount(0);
    await dialog.getByRole('button', { name: '只上架' }).click();
    expect(publishBody).toEqual({ push: false });
  });

  test('calendar: month grid, create a timed event in UTC, auto events read-only', async ({ page }) => {
    let query = null;
    let created = null;
    await page.route(/\/api\/v1\/admin\/calendar\?/, (route) => {
      query = Object.fromEntries(new URL(route.request().url()).searchParams);
      const day = `${taipeiToday().slice(0, 7)}-15`;
      return route.fulfill(ok([
        { id: 51, title: '電梯月保養', category: 'maintenance', allDay: false, startAt: `${day}T01:00:00Z`, endAt: `${day}T03:00:00Z`, startDate: null, endDate: null, location: 'A 棟', audience: 'all', audienceValue: null, note: null, sourceType: 'maintenance_schedule', sourceId: 3, editable: false },
        { id: 52, title: 'B2 清洗', category: 'other', allDay: true, startAt: null, endAt: null, startDate: day, endDate: null, location: null, audience: 'building', audienceValue: 'B', note: '請移車', sourceType: 'manual', sourceId: null, editable: true },
      ]));
    });
    await page.route(`${API}/calendar`, (route) => {
      created = route.request().postDataJSON();
      return route.fulfill(ok({ ...created, id: 60, editable: true, sourceType: 'manual' }));
    });
    await loginAs(page, '/calendar');

    await expect(page.getByRole('button', { name: /09:00 電梯月保養/ })).toBeVisible(); // 01:00Z = 09:00 Taiwan
    expect(query.from <= `${taipeiToday().slice(0, 7)}-01`).toBe(true);
    expect(query.category).toBeUndefined();

    await page.getByRole('button', { name: /電梯月保養/ }).click();
    let modal = page.locator('.modal.show');
    await expect(modal).toContainText('由維養排程產生');
    await expect(modal.getByRole('button', { name: '編輯' })).toHaveCount(0);
    await modal.getByRole('button', { name: '關閉' }).first().click();

    await page.getByRole('button', { name: '新增事件', exact: true }).click();
    modal = page.locator('.modal.show');
    await modal.getByLabel('標題').fill('管委會例會');
    await modal.getByLabel('類別').selectOption('meeting');
    await modal.getByLabel('開始').fill('2026-10-30T19:30');
    await modal.getByLabel('結束').fill('2026-10-30T21:30');
    await modal.getByRole('button', { name: '儲存' }).click();
    await expect.poll(() => created).not.toBeNull();
    expect(created).toMatchObject({
      title: '管委會例會', category: 'meeting', allDay: false,
      startAt: '2026-10-30T11:30:00.000Z', endAt: '2026-10-30T13:30:00.000Z', audience: 'all', audienceValue: null,
    });

    // unchecking a category filters by the rest
    await page.locator('label[for="cal-cat-other"]').click();
    await expect.poll(() => query.category).toBe('maintenance,event,meeting,outage');
  });

  test('push: send to a building after preview, then view deliveries', async ({ page }) => {
    let sent = null;
    await page.route(/\/api\/v1\/admin\/push-messages\?/, (route) => route.fulfill(ok([
      { id: 88, createdAt: '2026-10-27T01:00:00Z', createdBy: { userUid: 'u-admin', displayName: '王小明' }, source: 'manual', targetType: 'building', targetValue: 'A', targetLabel: 'A 棟', title: 'B2 停車場清洗', body: '請勿停放', status: 'sent', recipientCount: 2, deliveredCount: 2, failedCount: 0 },
    ], { page: 1, pageSize: 20, total: 1 })));
    await page.route(`${API}/push-messages`, (route) => {
      sent = route.request().postDataJSON();
      return route.fulfill(ok({ id: 89, targetLabel: 'A 棟', recipientCount: 2, status: 'sent' }));
    });
    await page.route(/\/api\/v1\/admin\/push-messages\/88\/deliveries/, (route) => route.fulfill(ok([
      { userUid: 'u-1', displayName: '王小美', householdLabel: 'A 棟 12F-1', result: 'skipped', error: null, sentAt: '2026-10-27T01:00:01Z' },
      { userUid: 'u-2', displayName: '李大同', householdLabel: 'A 棟 3F-2', result: 'no_device', error: null, sentAt: null },
    ], { page: 1, pageSize: 20, total: 2 })));
    await loginAs(page, '/push-messages');

    // building is the default target, so nothing goes to the whole community by accident
    await expect(page.locator('#pm-t-building')).toBeChecked();
    await page.getByRole('button', { name: '預覽並送出' }).click();
    await expect(page.getByText('請選擇對象')).toBeVisible();

    await page.getByLabel('棟別', { exact: true }).selectOption('A');
    await page.locator('#pm-title').fill('B2 停車場清洗');
    await page.locator('#pm-body').fill('10/28 全天請勿停放');
    await page.getByRole('button', { name: '預覽並送出' }).click();
    const modal = page.locator('.modal.show');
    await expect(modal).toContainText('A 棟住戶');
    await modal.getByRole('button', { name: '送出' }).click();
    expect(sent).toEqual({ targetType: 'building', targetValue: 'A', title: 'B2 停車場清洗', body: '10/28 全天請勿停放' });
    await expect(page.getByRole('status')).toContainText('已送出給 A 棟（2 人）');

    await page.getByRole('button', { name: '明細' }).click();
    const deliveries = page.locator('.modal.show');
    await expect(deliveries).toContainText('未推播（未設定 FCM 或通知已過期）');
    await expect(deliveries).toContainText('無推播裝置');
  });

  test('push: a message still sending refreshes on its own; queued deliveries read 排隊中', async ({ page }) => {
    let listCalls = 0;
    const message = { id: 90, createdAt: '2026-12-09T01:00:00Z', source: 'manual', targetType: 'household', targetValue: 'TEST-A-101', targetLabel: 'TEST A 101', title: '測試', body: '測試', recipientCount: 1 };
    await page.route(/\/api\/v1\/admin\/push-messages\?/, (route) => {
      listCalls += 1;
      const done = listCalls > 1;
      return route.fulfill(ok([{ ...message, status: done ? 'sent' : 'sending', deliveredCount: done ? 1 : 0, failedCount: 0 }], { page: 1, pageSize: 20, total: 1 }));
    });
    await page.route(/\/api\/v1\/admin\/push-messages\/90\/deliveries/, (route) => route.fulfill(ok([
      { userUid: 'u-1', displayName: '王小美', householdLabel: 'TEST A 101', result: 'pending', error: null, sentAt: null },
    ], { page: 1, pageSize: 20, total: 1 })));
    await loginAs(page, '/push-messages');

    await expect(page.getByText('送出中')).toBeVisible();
    await expect(page.getByText('已送出', { exact: true })).toBeVisible({ timeout: 10000 });
    expect(listCalls).toBe(2);

    await page.getByRole('button', { name: '明細' }).click();
    await expect(page.locator('.modal.show')).toContainText('排隊中');
  });

  test('rule types: list, add, deactivate', async ({ page }) => {
    let types = [
      { id: 1, name: '公共設施', sort: 10, isActive: true, ruleCount: 5 },
      { id: 2, name: '財務', sort: 20, isActive: true, ruleCount: 0 },
    ];
    const calls = [];
    await page.route(`${API}/rule-types`, (route) => {
      if (route.request().method() === 'POST') {
        const body = route.request().postDataJSON();
        calls.push(['POST', body]);
        types = [...types, { id: 3, name: body.name, sort: 30, isActive: true, ruleCount: 0 }];
        return route.fulfill(ok(types[2]));
      }
      return route.fulfill(ok(types));
    });
    await page.route(`${API}/rule-types/2`, (route) => {
      const body = route.request().postDataJSON();
      calls.push(['PATCH', body]);
      types = types.map((t) => (t.id === 2 ? { ...t, ...body } : t));
      return route.fulfill(ok(types[1]));
    });
    await loginAs(page, '/community/rules');

    await page.getByRole('button', { name: '管理類型' }).click();
    const modal = page.locator('.modal.show');
    await expect(modal.locator('tbody tr')).toHaveCount(2);
    await modal.getByPlaceholder('新類型名稱').fill('安全');
    await modal.getByRole('button', { name: '新增' }).click();
    await expect(modal.locator('tbody tr')).toHaveCount(3);
    await modal.locator('tr', { hasText: '財務' }).getByRole('button', { name: '停用' }).click();
    await expect(modal.locator('tr', { hasText: '財務' })).toContainText('停用');
    expect(calls).toEqual([['POST', { name: '安全' }], ['PATCH', { isActive: false }]]);
  });
});
