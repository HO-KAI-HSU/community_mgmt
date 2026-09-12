const { test, expect } = require('@playwright/test');

const backendBaseUrl = 'https://localhost:7171';
const frontendBaseUrl = 'https://localhost:8081';
const tinyPng = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9WnW0tQAAAAASUVORK5CYII=',
  'base64'
);

function jsonResponse(response) {
  return response.json();
}

async function uploadImage(request, name) {
  const response = await request.post(`${backendBaseUrl}/api/v1/admin/logistics/images`, {
    multipart: {
      files: {
        name,
        mimeType: 'image/png',
        buffer: tinyPng,
      },
    },
  });
  expect(response.ok()).toBeTruthy();
  const body = await jsonResponse(response);
  return body.data[0];
}

async function getLogistics(request) {
  const response = await request.get(
    `${backendBaseUrl}/api/v1/admin/logistics/list?status=%2A&type=%2A&keyword=%2A&page=1&pageSize=999`
  );
  expect(response.ok()).toBeTruthy();
  return jsonResponse(response);
}

async function ensureOneImageLogistics(request) {
  const list = await getLogistics(request);
  const existing = list.data.find((item) => Array.isArray(item.pics) && item.pics.length === 1);
  if (existing) {
    return existing;
  }

  const image = await uploadImage(request, `ui-seed-${Date.now()}.png`);
  const response = await request.post(`${backendBaseUrl}/api/v1/admin/logistics`, {
    data: {
      logisticsType: 'E2E-UI-SEED',
      householdUid: 'E2E-UI',
      address: '',
      logisticsThingsName: 'UI 一張圖片種子郵務',
      logisticsSender: 'Playwright UI',
      isNotify: false,
      status: 'arrival',
      trackingNumber: `UI-SEED-${Date.now()}`,
      note: 'Playwright seed',
      arrivedAt: new Date().toISOString(),
      pickupDeadlineAt: new Date(Date.now() + 7 * 86400000).toISOString(),
      pics: [{
        id: image.id,
        seqNumber: 1,
        fileName: image.fileName,
        type: image.type,
        picPath: image.picPath,
        picUrl: image.picUrl,
        isActive: true,
      }],
    },
  });
  expect(response.ok()).toBeTruthy();
  const body = await jsonResponse(response);
  return body.data || body;
}

function fieldInput(page, label) {
  return page.locator('.crud-design-panel .form-group').filter({ hasText: label }).locator('input').first();
}

function fieldSelect(page, label) {
  return page.locator('.crud-design-panel .form-group').filter({ hasText: label }).locator('select').first();
}

async function fillRequiredLogisticsFields(page, suffix) {
  await fieldInput(page, '戶別').fill(`UI-${suffix}`);
  await fieldInput(page, '類型').fill('一般包裹');
  await fieldInput(page, '品項名稱').fill(`Playwright ${suffix}`);
  await fieldSelect(page, '狀態').selectOption({ label: '待領取' });
  await fieldSelect(page, '是否已推播').selectOption({ label: '未推播' });
}

test.describe('real logistics UI flows', () => {
  test.use({ baseURL: frontendBaseUrl });

  test('creates a logistics record with two images through the UI', async ({ page, request }) => {
    const suffix = Date.now();
    const firstName = `ui-create-${suffix}-1.png`;
    const secondName = `ui-create-${suffix}-2.png`;
    let createdUid = '';

    await page.goto('/#/community/logistics', { waitUntil: 'domcontentloaded' });
    await expect(page.getByText('郵務管理').first()).toBeVisible();
    await page.getByRole('button', { name: '新增郵務' }).click();
    await fillRequiredLogisticsFields(page, suffix);

    const uploadResponses = [];
    const failedRequests = [];
    const uploadRequests = [];
    const consoleErrors = [];
    page.on('request', (request) => {
      if (request.url().includes('/api/v1/admin/logistics/images')) {
        uploadRequests.push(`${request.method()} ${request.url()}`);
      }
    });
    page.on('console', (message) => {
      if (message.type() === 'error' || message.text().includes('[crud]')) {
        consoleErrors.push(message.text());
      }
    });
    page.on('pageerror', (error) => consoleErrors.push(error.message));
    page.on('response', (response) => {
      if (response.url().includes('/api/v1/admin/logistics/images')) {
        uploadResponses.push(response);
        console.log('upload response', response.status(), response.url());
      }
    });
    page.on('requestfailed', (request) => {
      if (request.url().includes('/api/v1/admin/logistics/images')) {
        failedRequests.push(`${request.method()} ${request.url()} ${request.failure()?.errorText || ''}`);
      }
    });

    const imageInput = page.locator('.crud-design-panel .form-group').filter({ hasText: '郵務圖片' }).locator('input[type="file"]');
    await imageInput.setInputFiles([
      { name: firstName, mimeType: 'image/png', buffer: tinyPng },
      { name: secondName, mimeType: 'image/png', buffer: tinyPng },
    ]);

    await expect(page.getByText(firstName)).toBeVisible();
    await expect(page.getByText(secondName)).toBeVisible();
    await page.waitForTimeout(1000);
    console.log('upload requests', uploadRequests);
    console.log('upload failures', failedRequests);
    console.log('console errors', consoleErrors);
    console.log('file statuses', await page.locator('.crud-fileupload-files').allTextContents());
    await expect(page.getByText('已上傳')).toHaveCount(2);

    const createResponsePromise = page.waitForResponse(
      (response) => response.url().endsWith('/api/v1/admin/logistics') && response.request().method() === 'POST'
    );
    await page.getByRole('button', { name: '確認新增郵務' }).click();
    const createResponse = await createResponsePromise;
    expect(createResponse.ok()).toBeTruthy();
    const createBody = await createResponse.json();
    createdUid = createBody.data.uid;

    const detailResponse = await request.get(`${backendBaseUrl}/api/v1/admin/logistics/${createdUid}`);
    const detail = await detailResponse.json();
    expect(detail.data.pics).toHaveLength(2);
    expect(detail.data.pics.map((pic) => pic.seqNumber)).toEqual([1, 2]);
    expect(uploadResponses.length).toBe(2);
  });

  test('edits a one-image logistics record, adds an image, and updates through the UI', async ({ page, request }) => {
    const existing = await ensureOneImageLogistics(request);
    const newName = `ui-update-${Date.now()}.png`;

    await page.goto('/#/community/logistics', { waitUntil: 'domcontentloaded' });
    await expect(page.getByText('郵務管理').first()).toBeVisible();

    const row = page.locator('tbody tr').filter({ hasText: existing.uid });
    await expect(row).toBeVisible();
    await row.getByRole('button', { name: '編輯' }).click();

    const imageInput = page.locator('.crud-design-panel .form-group').filter({ hasText: '郵務圖片' }).locator('input[type="file"]');
    page.on('response', (response) => {
      if (response.url().includes('/api/v1/admin/logistics/images')) {
        console.log('update upload response', response.status(), response.url());
      }
    });
    await imageInput.setInputFiles({ name: newName, mimeType: 'image/png', buffer: tinyPng });
    await expect(page.getByText(newName)).toBeVisible();
    await page.waitForTimeout(1000);
    console.log('update file statuses', await page.locator('.crud-fileupload-files').allTextContents());
    await expect(page.getByText('已上傳')).toHaveCount(2);

    const updateResponsePromise = page.waitForResponse(
      (response) => response.url().includes(`/api/v1/admin/logistics/${existing.uid}`) && response.request().method() === 'PATCH'
    );
    page.on('request', (request) => {
      if (request.url().includes(`/api/v1/admin/logistics/${existing.uid}`) && request.method() === 'PATCH') {
        console.log('PATCH payload', request.postData());
      }
    });
    await page.getByRole('button', { name: '儲存郵務編輯' }).click();
    const updateResponse = await updateResponsePromise;
    expect(updateResponse.ok()).toBeTruthy();
    console.log('PATCH response', updateResponse.status(), await updateResponse.text());

    const detailResponse = await request.get(`${backendBaseUrl}/api/v1/admin/logistics/${existing.uid}`);
    const detail = await detailResponse.json();
    expect(detail.data.pics).toHaveLength(2);
    expect(detail.data.pics.map((pic) => pic.seqNumber)).toEqual([1, 2]);
  });
});
