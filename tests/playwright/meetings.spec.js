// Owners' meetings (stage B-5, spec 12), backend mocked.
// Needs the dev server (npm run serve). Run: npx playwright test tests/playwright/meetings.spec.js
const { test, expect } = require('@playwright/test');

const API = 'http://localhost:5168/api/v1/admin';
const user = {
  userUid: 'u-admin', displayName: '王小明', account: 'wang01',
  staffRole: { id: 1, code: 'super_admin', name: '最高管理者', isSystem: true },
  permissions: ['meeting:view', 'meeting:edit', 'meeting:export', 'announcement:view'],
  communityName: '晴空大地',
};
const deskUser = { ...user, userUid: 'u-desk', account: 'fd_a', displayName: '櫃台 A', permissions: ['meeting:view'] };

function ok(data, meta) {
  return { status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, message: '', data, meta }) };
}
function fail(status, message, details) {
  return { status, contentType: 'application/json', body: JSON.stringify({ success: false, error: { code: 'CONFLICT', message, details: details || [] } }) };
}

const meeting = {
  meetingUid: 'm1', title: '2026 年度區權人會議', type: 'regular', typeName: '定期', meetingDate: '2026-12-06', startTime: '14:00',
  location: 'B1 會議室', status: 'in_progress', statusName: '進行中', isReconvened: false, proxyLimitRatio: 0.2,
  agendaFile: null, proxyForm: null, note: null, attendeeCount: 10, presentCount: 1, motionCount: 1,
  publishedAt: '2026-11-20T02:00:00Z', startedAt: '2026-12-06T05:50:00Z', closedAt: null, minutesDueDate: null, minutesAnnouncement: null, minutesOverdue: false,
};

function attendee(id, label, status, extra) {
  return {
    id, householdUid: label.replace(/ 棟 /, '-'), householdLabel: label, building: label[0], ownerName: `區權人${id}`, representative: `區權人${id}`,
    exclusiveArea: 50, ownershipRatio: 10, attendanceStatus: status, attendanceStatusName: { absent: '未報到', present: '本人出席', proxy: '代理出席', left: '已簽退' }[status],
    checkedInAt: status === 'absent' ? null : '2026-12-06T06:02:00Z', checkedOutAt: null, proxyName: null, proxyDocumentReceived: false, proxyDocument: null,
    checkedInBy: null, note: null, ...extra,
  };
}

const attendees = [
  attendee(101, 'A 棟 12F-1', 'absent'),
  attendee(102, 'A 棟 12F-2', 'proxy', { proxyName: '林小姐' }),
  attendee(103, 'A 棟 13F-1', 'present'),
  attendee(104, 'B 棟 2F-1', 'absent'),
];

const quorum = {
  totalHouseholds: 10, totalRatio: 100, countedTotalRatio: 100, presentHouseholds: 1, proxyHouseholds: 1, attendingHouseholds: 2,
  attendingRatio: 20, attendingArea: 100, householdPercent: 20, ratioPercent: 20, cappedHouseholds: [],
  thresholds: {
    special: { name: '特別決議', householdRequired: 66.67, ratioRequired: 66.67, inclusive: true, met: false },
    ordinary: { name: '一般決議', householdRequired: 50, ratioRequired: 50, inclusive: false, met: false },
  },
};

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

test.describe('meetings', () => {
  test.beforeEach(async ({ page }) => {
    await page.route('http://localhost:5168/**', (route) => route.fulfill(ok([], { page: 1, pageSize: 20, total: 0 })));
  });

  test('list flags overdue minutes; draft generation asks before listing households without a share', async ({ page }) => {
    const draft = { ...meeting, meetingUid: 'm2', title: '臨時會', status: 'draft', statusName: '草稿', attendeeCount: 0, presentCount: 0, motionCount: 0 };
    const closed = { ...meeting, meetingUid: 'm3', title: '外牆修繕臨時會', status: 'closed', statusName: '已結束', minutesOverdue: true, minutesDueDate: '2026-11-16' };
    await page.route(/\/api\/v1\/admin\/meetings\?/, (route) => route.fulfill(ok([meeting, draft, closed], { page: 1, pageSize: 20, total: 3 })));
    const generateBodies = [];
    await page.route(`${API}/meetings/m2`, (route) => route.fulfill(ok(draft)));
    await page.route(`${API}/meetings/m2/attendees/generate`, (route) => {
      const body = route.request().postDataJSON();
      generateBodies.push(body);
      if (!body.allowMissing) return route.fulfill(fail(409, '有 2 戶沒有面積或持分比例，請先到戶別與產權補齊', [{ field: 'householdUid', message: 'A-3' }, { field: 'householdUid', message: 'B-9' }]));
      return route.fulfill(ok({ attendeeCount: 10, totalRatio: 100, missing: 2 }));
    });
    const dialogs = [];
    page.on('dialog', (d) => { dialogs.push(d.message()); d.accept(); });
    await loginAs(page, '/meetings');

    await expect(page.locator('tr', { hasText: '外牆修繕臨時會' })).toContainText('會議紀錄逾期未公告');
    await expect(page.locator('tr', { hasText: '2026 年度區權人會議' }).getByRole('link', { name: '報到' })).toBeVisible();
    await expect(page.locator('tr', { hasText: '臨時會' }).filter({ hasNotText: '外牆' }).getByRole('link', { name: '報到' })).toHaveCount(0);

    await page.getByRole('link', { name: '臨時會', exact: true }).click();
    await page.getByRole('button', { name: '產生出席名單' }).click();
    await expect.poll(() => generateBodies.length).toBe(2);
    expect(generateBodies).toEqual([{ allowMissing: false }, { allowMissing: true }]);
    expect(dialogs[0]).toContain('A-3、B-9');
    await expect.poll(() => dialogs.length).toBe(2);
    expect(dialogs[1]).toContain('2 戶沒有持分，以 0% 列入');
  });

  test('desk check-in: search, proxy count warning, and a 409 from another desk', async ({ page }) => {
    let list = attendees.map((a) => ({ ...a }));
    const checkIns = [];
    await page.route(`${API}/meetings/m1`, (route) => route.fulfill(ok(meeting)));
    await page.route(/\/api\/v1\/admin\/meetings\/m1\/attendees/, (route) => route.fulfill(ok(list)));
    await page.route(`${API}/meetings/m1/quorum`, (route) => route.fulfill(ok(quorum)));
    await page.route(/meeting-attendees\/\d+\/check-in/, (route) => {
      const id = Number(route.request().url().match(/attendees\/(\d+)/)[1]);
      checkIns.push({ id, body: route.request().postDataJSON() });
      if (id === 104) {
        list = list.map((a) => (a.id === 104 ? { ...a, attendanceStatus: 'present', attendanceStatusName: '本人出席' } : a));
        return route.fulfill(fail(409, '已由 櫃台 B 於 14:02 報到'));
      }
      const updated = { ...list.find((a) => a.id === id), attendanceStatus: 'proxy', attendanceStatusName: '代理出席', proxyName: route.request().postDataJSON().proxyName };
      list = list.map((a) => (a.id === id ? updated : a));
      return route.fulfill(ok({ attendee: updated, quorum: { ...quorum, attendingHouseholds: 3, proxyHouseholds: 2 } }));
    });
    await loginAs(page, '/meetings/m1/check-in', deskUser);

    await expect(page.getByText('門檻（一般決議）：人數與持分都需超過 50%')).toBeVisible();
    await expect(page.locator('.threshold-row').first()).toContainText('一般決議'); // ordinary before special
    await page.getByPlaceholder(/戶號、姓名或代理人/).fill('a12f1');
    await expect(page.locator('.attendee-row')).toHaveCount(1); // dashes and 棟 are ignored
    await page.locator('.attendee-row', { hasText: 'A 棟 12F-1' }).click();
    await page.getByLabel('代理人', { exact: true }).check({ force: true });
    await page.getByPlaceholder('代理人姓名').fill('林 小姐');
    // 10 households × 20% = 2; 林小姐 already has 1, this one makes 2: allowed.
    await expect(page.getByRole('status')).toContainText('「林 小姐」已代理 1 戶（持分 10%）。');
    await page.getByRole('button', { name: '報 到' }).click();
    await expect.poll(() => checkIns.length).toBe(1);
    expect(checkIns[0]).toEqual({ id: 101, body: { mode: 'proxy', proxyName: '林 小姐', proxyDocumentReceived: false } });
    await expect(page.locator('[data-test="attending"]')).toHaveText('3');

    // A third household for the same proxy would pass the limit.
    await page.getByPlaceholder(/戶號、姓名或代理人/).fill('B');
    await page.locator('.attendee-row', { hasText: 'B 棟 2F-1' }).click();
    await page.getByLabel('代理人', { exact: true }).check({ force: true });
    await page.getByPlaceholder('代理人姓名').fill('林小姐');
    await expect(page.getByRole('status')).toContainText('已代理 2 戶（持分 20%）；再代理這戶會超過全部的 20%');

    await page.getByLabel('本人', { exact: true }).check({ force: true });
    await page.getByRole('button', { name: '報 到' }).click();
    await expect(page.getByRole('alert')).toContainText('已由 櫃台 B 於 14:02 報到');
    await expect(page.locator('.attendee-row', { hasText: 'B 棟 2F-1' })).toContainText('本人出席'); // reloaded
  });

  test('vote by household sends the chosen attendee ids; totals are checked against attendance', async ({ page }) => {
    const motion = { id: 12, seq: 1, title: '外牆修繕案', content: '', resolutionType: 'special', resolutionTypeName: '特別決議', result: 'pending', resultName: '未表決' };
    let voteBody = null;
    await page.route(`${API}/meetings/m1`, (route) => route.fulfill(ok(meeting)));
    await page.route(/\/api\/v1\/admin\/meetings\/m1\/attendees/, (route) => route.fulfill(ok(attendees)));
    await page.route(`${API}/meetings/m1/quorum`, (route) => route.fulfill(ok(quorum)));
    await page.route(`${API}/meetings/m1/motions`, (route) => route.fulfill(ok([motion])));
    await page.route(`${API}/meeting-motions/12/vote`, (route) => {
      voteBody = route.request().postDataJSON();
      return route.fulfill(ok({ ...motion, result: 'passed', resultName: '通過' }));
    });
    await loginAs(page, '/meetings/m1?tab=motions');

    await page.getByRole('button', { name: '表決' }).click();
    const m = page.locator('.modal.show');
    await expect(m.locator('tbody tr')).toHaveCount(2); // only attending households
    await m.getByRole('button', { name: '輸入合計' }).click();
    await m.getByLabel('贊成戶數').fill('2');
    await m.getByLabel('贊成持分（%）').fill('20');
    await m.getByLabel('反對戶數').fill('1');
    await m.getByLabel('反對持分（%）').fill('0');
    await m.getByRole('button', { name: '登錄表決結果' }).click();
    await expect(m.getByRole('alert')).toContainText('不可超過出席戶數（2 戶）');
    expect(voteBody).toBeNull();

    await m.getByRole('button', { name: '逐戶勾選' }).click();
    await m.locator('label[for="v-102-approve"]').click();
    await m.locator('label[for="v-103-reject"]').click();
    await m.getByRole('button', { name: '登錄表決結果' }).click();
    await expect.poll(() => voteBody).toEqual({ approveAttendeeIds: [102], rejectAttendeeIds: [103] });
  });

  test('editing an in-progress meeting sends only the note; desk users see no edit buttons', async ({ page }) => {
    let patch = null;
    await page.route(`${API}/meetings/m1`, (route) => {
      if (route.request().method() === 'PATCH') {
        patch = route.request().postDataJSON();
        return route.fulfill(ok({ ...meeting, note: '改到 B2' }));
      }
      return route.fulfill(ok(meeting));
    });
    await page.route(`${API}/meetings/m1/quorum`, (route) => route.fulfill(ok(quorum)));
    await loginAs(page, '/meetings/m1');

    await page.getByRole('button', { name: '編輯', exact: true }).click();
    const m = page.locator('.modal.show');
    await expect(m.getByText('會議進行中，只能修改備註與附件。')).toBeVisible();
    await expect(m.getByLabel('會議名稱')).toBeDisabled();
    await m.getByLabel('備註').fill('改到 B2');
    await m.getByRole('button', { name: '儲存' }).click();
    await expect.poll(() => patch).toEqual({ note: '改到 B2' });
  });

  test('desk role: no edit actions on the detail page', async ({ page }) => {
    await page.route(`${API}/meetings/m1`, (route) => route.fulfill(ok(meeting)));
    await page.route(`${API}/meetings/m1/quorum`, (route) => route.fulfill(ok(quorum)));
    await loginAs(page, '/meetings/m1', deskUser);
    await expect(page.getByRole('link', { name: '報到' })).toBeVisible();
    await expect(page.getByRole('button', { name: '編輯', exact: true })).toHaveCount(0);
    await expect(page.getByRole('button', { name: '結束會議' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: /匯出簽到表/ })).toHaveCount(0);
  });
});
