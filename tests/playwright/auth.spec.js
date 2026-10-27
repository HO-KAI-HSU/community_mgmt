// Admin login, permission menu and token refresh, with the backend mocked.
// Needs the dev server (npm run serve). Run: npx playwright test tests/playwright/auth.spec.js
const { test, expect } = require('@playwright/test');

const API = 'http://localhost:5168/api/v1/admin';

const frontDeskUser = {
  userUid: 'u-1',
  displayName: '李大華',
  account: 'lee88',
  staffRole: { id: 3, code: 'front_desk', name: '櫃台', isSystem: true },
  permissions: ['logistics:view', 'logistics:edit', 'rule:view', 'facility:view'],
  communityName: '晴空大地',
  baPortalUrl: '',
};

function ok(data, meta) {
  return { status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, message: '', data, meta }) };
}

function fail(status, code, message, details = []) {
  return {
    status,
    contentType: 'application/json',
    body: JSON.stringify({ success: false, error: { code, message, details, traceId: 'trace-1' } }),
  };
}

// Anything not mocked by a test gets an empty success, so tests never reach a real backend.
// Registered first: routes added later take priority.
async function mockEverythingElse(page) {
  await page.route('http://localhost:5168/**', (route) =>
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, message: '', data: [], meta: { page: 1, pageSize: 20, total: 0 } }) })
  );
}

// Serve public/config.js with login turned on (previewAuth: false).
async function useRealLogin(page) {
  await page.route('**/config.js', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/javascript',
      body: 'var config = { "host": "http://localhost:5168", "imgUrl": "http://localhost:5168/", "previewAuth": false };',
    })
  );
}

async function mockEmptyLists(page) {
  await page.route(/\/api\/v1\/admin\/(rules|logistics\/list|facilities\/list|facilities\/reservations\/list)/, (route) =>
    route.fulfill(ok([], { page: 1, pageSize: 20, total: 0 }))
  );
}

async function login(page, account = 'lee88', password = 'secret123') {
  await page.getByPlaceholder('帳號').fill(account);
  await page.getByPlaceholder('密碼').fill(password);
  await page.getByRole('button', { name: '登入' }).click();
}

test.describe('admin login and permissions', () => {
  test.beforeEach(async ({ page }) => {
    await mockEverythingElse(page);
    await useRealLogin(page);
    await mockEmptyLists(page);
  });

  test('redirects to login, shows API errors, then logs in', async ({ page }) => {
    let loginBody = null;
    let attempts = 0;
    await page.route(`${API}/auth/login`, (route) => {
      attempts += 1;
      loginBody = route.request().postDataJSON();
      if (attempts === 1) {
        return route.fulfill(fail(401, 'UNAUTHENTICATED', '帳號或密碼錯誤'));
      }
      return route.fulfill(ok({ accessToken: 'access-1', expiresIn: 900, refreshToken: 'refresh-1', user: frontDeskUser }));
    });

    await page.goto('/#/community/logistics');
    await expect(page).toHaveURL(/#\/login\?redirect=/);

    await login(page, 'lee88', 'wrong');
    await expect(page.getByRole('alert')).toHaveText('帳號或密碼錯誤');
    expect(loginBody).toEqual({ account: 'lee88', password: 'wrong' });

    await login(page);
    await expect(page).toHaveURL(/#\/community\/logistics$/);
    await expect(page.getByText('李大華（櫃台）')).toBeVisible();
    await expect(page.locator('.brand-text')).toHaveText('晴空大地 管理後台');
  });

  test('menu and buttons follow permissions', async ({ page }) => {
    await page.route(`${API}/auth/login`, (route) =>
      route.fulfill(ok({ accessToken: 'access-1', expiresIn: 900, refreshToken: 'refresh-1', user: frontDeskUser }))
    );
    await page.goto('/#/login');
    await login(page);

    const sidebar = page.locator('.main-sidebar');
    await expect(sidebar.getByText('郵務')).toBeVisible();
    await expect(sidebar.getByText('規約辦法')).toBeVisible();
    await expect(sidebar.getByText('巡邏')).toHaveCount(0);
    await expect(sidebar.getByText('資產設備')).toHaveCount(0);

    // rule:view only -> no create button on the rules page
    await page.goto('/#/community/rules');
    await expect(page.getByRole('button', { name: '新增公約' })).toHaveCount(0);

    // logistics:edit -> create button visible
    await page.goto('/#/community/logistics');
    await expect(page.getByRole('button', { name: '新增郵務' })).toBeVisible();

    // no patrol:view -> forbidden page
    await page.goto('/#/community/patrol');
    await expect(page.getByText('沒有權限')).toBeVisible();
  });

  test('refreshes an expired access token once and retries', async ({ page }) => {
    await page.route(`${API}/auth/login`, (route) =>
      route.fulfill(ok({ accessToken: 'access-1', expiresIn: 900, refreshToken: 'refresh-1', user: frontDeskUser }))
    );
    let refreshCalls = 0;
    await page.route(`${API}/auth/refresh`, (route) => {
      refreshCalls += 1;
      expect(route.request().postDataJSON()).toEqual({ refreshToken: 'refresh-1' });
      return route.fulfill(ok({ accessToken: 'access-2', expiresIn: 900, refreshToken: 'refresh-2', user: frontDeskUser }));
    });
    const seenTokens = [];
    await page.route(/\/api\/v1\/admin\/logistics\/list/, (route) => {
      const header = route.request().headers().authorization;
      seenTokens.push(header);
      if (header === 'Bearer access-1') {
        return route.fulfill(fail(401, 'TOKEN_EXPIRED', '登入已逾時'));
      }
      return route.fulfill(ok([], { page: 1, pageSize: 20, total: 0 }));
    });

    await page.goto('/#/login?redirect=/community/logistics');
    await login(page);
    await expect(page).toHaveURL(/#\/community\/logistics$/);
    await expect.poll(() => seenTokens).toEqual(['Bearer access-1', 'Bearer access-2']);
    expect(refreshCalls).toBe(1);
    await expect(page.getByText('李大華（櫃台）')).toBeVisible();
  });

  test('UNAUTHENTICATED sends the user back to login', async ({ page }) => {
    await page.route(`${API}/auth/login`, (route) =>
      route.fulfill(ok({ accessToken: 'access-1', expiresIn: 900, refreshToken: 'refresh-1', user: frontDeskUser }))
    );
    await page.goto('/#/login');
    await login(page);
    await expect(page.getByText('李大華（櫃台）')).toBeVisible();

    await page.unroute(/\/api\/v1\/admin\/(rules|logistics\/list|facilities\/list|facilities\/reservations\/list)/);
    await page.route(/\/api\/v1\/admin\/rules/, (route) => route.fulfill(fail(401, 'UNAUTHENTICATED', '請重新登入')));
    await page.goto('/#/community/rules');
    await expect(page).toHaveURL(/#\/login\?.*reason=expired/);
    await expect(page.getByRole('alert')).toHaveText('登入已逾時，請重新登入');
  });

  test('a tab with copied session storage must log in again', async ({ page, context }) => {
    await page.route(`${API}/auth/login`, (route) =>
      route.fulfill(ok({ accessToken: 'access-1', expiresIn: 900, refreshToken: 'refresh-1', user: frontDeskUser }))
    );
    await page.goto('/#/login');
    await login(page);
    await expect(page.getByText('李大華（櫃台）')).toBeVisible();
    const copied = await page.evaluate(() => JSON.stringify(Object.assign({}, window.sessionStorage)));

    // Like "Duplicate tab": same sessionStorage, but a new window (window.name not ours).
    const copy = await context.newPage();
    await mockEverythingElse(copy);
    await useRealLogin(copy);
    let meCalls = 0;
    await copy.route(`${API}/auth/me`, (route) => {
      meCalls += 1;
      return route.fulfill(ok(frontDeskUser));
    });
    await copy.addInitScript((data) => {
      if (window.location.hash === '' || !window.sessionStorage.length) {
        Object.entries(JSON.parse(data)).forEach(([key, value]) => window.sessionStorage.setItem(key, value));
      }
    }, copied);
    await copy.goto('/#/community/logistics');
    await expect(copy).toHaveURL(/#\/login/);
    expect(meCalls).toBe(0);

    // The original tab keeps working.
    await page.route(`${API}/auth/me`, (route) => route.fulfill(ok(frontDeskUser)));
    await page.reload();
    await expect(page.getByText('李大華（櫃台）')).toBeVisible();
  });

  test('a reload keeps the session; logout clears it', async ({ page }) => {
    await page.route(`${API}/auth/login`, (route) =>
      route.fulfill(ok({ accessToken: 'access-1', expiresIn: 900, refreshToken: 'refresh-1', user: frontDeskUser }))
    );
    await page.route(`${API}/auth/me`, (route) => route.fulfill(ok(frontDeskUser)));
    let logoutBody = null;
    await page.route(`${API}/auth/logout`, (route) => {
      logoutBody = route.request().postDataJSON();
      return route.fulfill(ok(null));
    });

    await page.goto('/#/login');
    await login(page);
    await expect(page.getByText('李大華（櫃台）')).toBeVisible();

    await page.reload();
    await expect(page.getByText('李大華（櫃台）')).toBeVisible();

    page.once('dialog', (dialog) => dialog.accept());
    await page.getByText('李大華（櫃台）').click();
    await page.getByText('登出').click();
    await expect(page).toHaveURL(/#\/login/);
    expect(logoutBody).toEqual({ refreshToken: 'refresh-1' });

    await page.goto('/#/community/logistics');
    await expect(page).toHaveURL(/#\/login/);
  });
});
