const assert = require('assert');
const { frequencyLabel, expiryLabel, validateItems } = require('../src/utils/maintenance');

assert.strictEqual(frequencyLabel('month', 1), '每月 1 次');
assert.strictEqual(frequencyLabel('half_year', 2), '每半年 2 次');

assert.deepStrictEqual(expiryLabel(null), { text: '不會到期', className: 'text-muted' });
assert.deepStrictEqual(expiryLabel(-3), { text: '已過期 3 天', className: 'text-danger font-weight-bold' });
assert.deepStrictEqual(expiryLabel(0), { text: '今天到期', className: 'text-danger font-weight-bold' });
assert.strictEqual(expiryLabel(20).className, 'text-danger');
assert.strictEqual(expiryLabel(45).className, 'text-warning');
assert.strictEqual(expiryLabel(120).className, 'text-muted');

assert.deepStrictEqual(validateItems([
  { assetUid: 'a1', period: 'month', frequency: 1 },
  { assetCategoryId: 3, title: '', period: 'quarter', frequency: 1 },
  { period: 'month', frequency: 1 },
  { assetUid: 'a2', period: 'daily', frequency: 1 },
  { assetUid: 'a3', period: 'week', frequency: 40 },
  { assetCategoryId: 3, title: '全區滅火器', period: 'quarter', frequency: 1 },
]), {
  1: '整個類別需填項目名稱',
  2: '請選擇資產或類別',
  3: '請選擇週期',
  4: '頻次需為 1～31',
});

console.log('maintenance test passed');
