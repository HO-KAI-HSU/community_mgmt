// Screenshots for the button style comparison (docs/screens/buttons/<before|after>/).
// Needs the dev server. Usage: node tests/screens/button-screens.js before|after
const path = require('path');
const fs = require('fs');
const { chromium } = require('@playwright/test');

const BASE = 'https://localhost:8081';
const API = 'http://localhost:5168/api/v1/admin';
const OUT = path.join(__dirname, '..', '..', 'docs', 'screens', 'buttons', process.argv[2] || 'before');
const MODULES = ['account', 'alarm', 'asset', 'facility', 'fee', 'logistics', 'visitor', 'patrol', 'rule'];
const user = {
  userUid: 'u-admin', displayName: '王小明', account: 'wang01', staffRole: { id: 1, code: 'super_admin', name: '最高管理者', isSystem: true },
  permissions: MODULES.flatMap((m) => [`${m}:view`, `${m}:edit`, `${m}:export`]), communityName: '晴空大地',
};
const ok = (data, meta) => ({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, message: '', data, meta }) });
const today = new Date(Date.now() + 8 * 3600e3).toISOString().slice(0, 10);
const month = today.slice(0, 7);
const now = Date.now();

const mocks = [
  [/\/facilities\/list/, ok([{ facilityId: 3, facilityName: '健身房', location: 'B1', openTime: '06:00', closeTime: '22:00', slotMinutes: 60, advanceDays: 14, needApproval: true, isActive: true, maxPeople: 6 }], { total: 1 })],
  [/\/facilities\/reservations\/list/, ok([
    { reservationUid: 'R1', facilityId: 3, facilityName: '健身房', householdUid: 'A-12F-1', contactName: '王小美', peopleCount: 2, startedAt: new Date(now + 3600e3).toISOString(), endAt: new Date(now + 7200e3).toISOString(), status: 'pending' },
    { reservationUid: 'R2', facilityId: 3, facilityName: '健身房', householdUid: 'B-3F-2', contactName: '陳先生', peopleCount: 1, startedAt: new Date(now - 600e3).toISOString(), endAt: new Date(now + 3000e3).toISOString(), status: 'approved' },
  ], { total: 2 })],
  [/\/visitors\/counts/, ok({ onSite: 2, onSitePeople: 3, todayBooked: 1, todayArrived: 4 })],
  [/\/api\/v1\/admin\/visitors(\?.*)?$/, ok([
    { visitorUid: 'v1', source: 'desk', status: 'arrived', statusName: '在場', household: { householdUid: 'A-12F-1', label: 'A 棟 12F-1' }, visitorName: '林先生', phone: '0912345678', peopleCount: 2, purposeType: 'visit', purposeName: '親友', expectedDate: today, arrivedAt: new Date(now - 3600e3).toISOString(), accessCardNo: 'V-08', photo: null },
    { visitorUid: 'v2', source: 'desk', status: 'arrived', statusName: '在場', household: null, visitorName: '永大機電', peopleCount: 1, purposeType: 'vendor', purposeName: '廠商', reason: '電梯保養', expectedDate: today, arrivedAt: new Date(now - 7200e3).toISOString(), accessCardNo: null, photo: null },
  ], { total: 2 })],
  [/\/fee-settings/, ok({ current: { effectiveMonth: '2026-01', unitPricePerPing: 60, dueDay: 15, autoGenerate: false }, upcoming: null, history: [] })],
  [/\/fee-bills\/months/, ok([{ month, billCount: 3, totalAmount: 6252, paidAmount: 2584, collectionRate: 41.3, overdueCount: 1 }])],
  [/\/api\/v1\/admin\/fee-bills(\?.*)?$/, ok([
    { billUid: 'b1', billMonth: month, household: { label: 'TEST A 101' }, amount: 2084, paidAmount: 2084, balance: 0, dueDate: `${month}-15`, status: 'paid', statusName: '已繳清', overdue: false, lastPaidOn: today },
    { billUid: 'b2', billMonth: month, household: { label: 'TEST A 102' }, amount: 2084, paidAmount: 500, balance: 1584, dueDate: `${month}-15`, status: 'partial', statusName: '部分繳納', overdue: false },
    { billUid: 'b3', billMonth: month, household: { label: 'A-3' }, amount: 2084, paidAmount: 0, balance: 2084, dueDate: `${month}-15`, status: 'unpaid', statusName: '未繳', overdue: true, overdueDays: 5 },
  ], { total: 3, summary: { billCount: 3, totalAmount: 6252, paidAmount: 2584, unpaidCount: 2, overdueCount: 1, collectionRate: 41.3 } })],
  [/\/alarms\/summary/, ok({ unresolved: 2, open: 1, latestId: 40, byLevel: { 1: 0, 2: 0, 3: 1, 4: 1 }, critical: [] })],
  [/\/api\/v1\/admin\/alarms(\?.*)?$/, ok([
    { id: 40, level: 4, status: 'open', statusName: '未處理', message: '火警', point: { pointCode: 'FA-B1-01', pointName: '消防受信總機' }, source: { name: 'BA 系統（測試）' }, occurredAt: new Date(now - 1800e3).toISOString(), occurrences: 1 },
    { id: 39, level: 3, status: 'acknowledged', statusName: '已確認', message: '低水位', point: { pointCode: 'WT-RF-01', pointName: '屋頂水塔液位' }, source: { name: 'BA 系統（測試）' }, occurredAt: new Date(now - 5400e3).toISOString(), occurrences: 3, handlingNote: '已派人前往' },
  ], { total: 2 })],
  [/\/alarm-points\/categories/, ok(['消防', '給排水'])],
  [/\/api\/v1\/admin\/logistics\/list/, ok([
    { uid: 'L1', serialNo: `${today.replace(/-/g, '')}-001`, householdUid: 'A-12F-1', householdLabel: 'A 棟 12F-1', recipientName: '王小美', logisticsType: '一般包裹', temperature: 'chilled', logisticsThingsName: '紙箱', logisticsSender: '黑貓', trackingNumber: '7731002', storageLocation: '冷藏櫃', status: 'overdue', arrivedAt: new Date(now - 4 * 86400e3).toISOString(), waitingDays: 4, reminderCount: 2, pics: [] },
    { uid: 'L2', serialNo: `${today.replace(/-/g, '')}-002`, householdUid: 'B-3F-2', householdLabel: 'B 棟 3F-2', logisticsType: '一般包裹', temperature: 'normal', logisticsThingsName: '信封', logisticsSender: '郵局', trackingNumber: '8812055', storageLocation: 'A 櫃 3 層', status: 'arrival', arrivedAt: new Date(now - 3600e3).toISOString(), waitingDays: 0, reminderCount: 0, pics: [] },
  ], { total: 2 })],
];

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch({ channel: 'chrome' });
  const context = await browser.newContext({ viewport: { width: 1366, height: 768 }, ignoreHTTPSErrors: true });
  const page = await context.newPage();
  await page.route('http://localhost:5168/**', (route) => route.fulfill(ok([], { page: 1, pageSize: 20, total: 0 })));
  for (const [pattern, response] of mocks) await page.route(pattern, (route) => route.fulfill(response));
  await page.route('**/config.js', (route) => route.fulfill({ status: 200, contentType: 'application/javascript', body: 'var config = { "host": "http://localhost:5168", "previewAuth": false };' }));
  await page.route(`${API}/auth/login`, (route) => route.fulfill(ok({ accessToken: 'a-1', expiresIn: 900, refreshToken: 'r-1', user })));
  await page.route(`${API}/auth/me`, (route) => route.fulfill(ok(user)));
  await page.goto(`${BASE}/#/login`);
  await page.getByPlaceholder('帳號').fill(user.account);
  await page.getByPlaceholder('密碼').fill('secret123');
  await page.getByRole('button', { name: '登入' }).click();
  await page.waitForURL(/#\/$/);

  const shot = async (name, route, prepare) => {
    await page.goto(`${BASE}/#${route}`);
    await page.waitForTimeout(800);
    if (prepare) await prepare();
    await page.waitForTimeout(300);
    await page.screenshot({ path: path.join(OUT, `${name}.png`) });
    console.log('saved', name);
  };
  await shot('1-facilities-legacy', '/community/facilities', () => page.evaluate(() => window.scrollTo(0, 380)));
  await shot('2-logistics-table-actions', '/community/logistics');
  await shot('3-visitors', '/visitors');
  await shot('4-fees', '/fees');
  await shot('5-alarms', '/alarms');
  await shot('6-dialog-visitor-checkin', '/visitors', async () => {
    await page.locator('.content-wrapper button', { hasText: '櫃台登記' }).first().click();
    await page.locator('.modal.show').waitFor();
  });
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
