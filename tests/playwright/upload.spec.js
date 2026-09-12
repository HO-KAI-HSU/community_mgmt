const fs = require('fs');
const path = require('path');
const { test, expect } = require('@playwright/test');

const tinyPngBase64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9WnW0tQAAAAASUVORK5CYII=';

function writeFixture(testInfo, fileName, content) {
  const filePath = testInfo.outputPath(fileName);
  fs.writeFileSync(filePath, content);
  return filePath;
}

function multipartBodyToText(request) {
  const body = request.postDataBuffer();
  return body ? body.toString('latin1') : '';
}

async function mockAdminList(page, urlPattern, items = []) {
  await page.route(urlPattern, async (route) => {
    if (route.request().method() !== 'GET') {
      return route.continue();
    }
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        success: true,
        data: items,
        meta: { page: 1, pageSize: 999, total: items.length },
      }),
    });
  });
}

test.describe('upload flows', () => {
  test('rules attachment upload works', async ({ page }, testInfo) => {
    const uploadFile = writeFixture(testInfo, 'rule-attachment.pdf', Buffer.from('fake pdf payload'));
    let uploadBody = '';

    await mockAdminList(page, '**/api/v1/admin/rules**');
    await page.route('**/api/v1/admin/rules/files', async (route) => {
      uploadBody = multipartBodyToText(route.request());
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          data: {
            files: [
              {
                id: 101,
                fileName: 'rule-attachment.pdf',
                fileUrl: '/uploads/rules/rule-attachment.pdf',
                filePath: 'C:\\uploads\\rules\\rule-attachment.pdf',
              },
            ],
          },
        }),
      });
    });

    await page.goto('/#/community/rules', { waitUntil: 'domcontentloaded' });
    await page.getByRole('button', { name: '新增公約' }).click();

    const attachmentInput = page.locator('.crud-design-panel .form-group').filter({ hasText: '關聯文件' }).locator('input[type="file"]');
    await attachmentInput.setInputFiles(uploadFile);

    await expect(page.getByText('rule-attachment.pdf')).toBeVisible();
    await expect(page.getByText('已上傳')).toBeVisible();
    expect(uploadBody).toContain('name="files"');
    expect(uploadBody).toContain('filename="rule-attachment.pdf"');
  });

  test('logistics image upload works', async ({ page }, testInfo) => {
    const uploadFile = writeFixture(testInfo, 'logistics-image.png', Buffer.from(tinyPngBase64, 'base64'));
    let uploadBody = '';

    await mockAdminList(page, '**/api/v1/admin/logistics/list**');
    await page.route('**/api/v1/admin/logistics/images', async (route) => {
      uploadBody = multipartBodyToText(route.request());
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          data: {
            files: [
              {
                id: 201,
                fileName: 'logistics-image.png',
                picUrl: '/uploads/logistics/logistics-image.png',
                picPath: 'C:\\uploads\\logistics\\logistics-image.png',
              },
            ],
          },
        }),
      });
    });

    await page.goto('/#/community/logistics', { waitUntil: 'domcontentloaded' });
    await page.getByRole('button', { name: '新增郵務' }).click();

    const imageInput = page.locator('.crud-design-panel .form-group').filter({ hasText: '郵務圖片' }).locator('input[type="file"]');
    await imageInput.setInputFiles(uploadFile);

    await expect(page.getByText('logistics-image.png')).toBeVisible();
    await expect(page.getByText('已上傳')).toBeVisible();
    expect(uploadBody).toContain('name="files"');
    expect(uploadBody).toContain('filename="logistics-image.png"');
  });
});