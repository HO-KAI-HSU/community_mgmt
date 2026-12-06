const assert = require('assert');
const {
  money, pingFromArea, statusText, statusBadge, addMonths, paymentErrors, settingErrors, householdPayload, householdErrors, percent,
} = require('../src/utils/fees');

assert.strictEqual(money(250080), '250,080');
assert.strictEqual(money(-2084), '-2,084');
assert.strictEqual(money(null), '—');

// 98.32 ㎡ × 0.3025 = 29.7418 -> 29.74 坪
assert.strictEqual(pingFromArea(98.32), 29.74);
assert.strictEqual(pingFromArea(null), null);

assert.strictEqual(statusText({ status: 'unpaid', statusName: '未繳', overdue: true, overdueDays: 5 }), '未繳・逾期 5 天');
assert.strictEqual(statusText({ status: 'paid', overdue: false }), '已繳清');
assert.strictEqual(statusBadge({ status: 'partial', overdue: true }), 'badge-danger');
assert.strictEqual(statusBadge({ status: 'paid', overdue: false }), 'badge-success');

assert.strictEqual(addMonths('2026-12', 1), '2027-01');
assert.strictEqual(addMonths('2026-01', -1), '2025-12');

const pay = { amount: 2084, method: 'cash', paidOn: '2026-12-05', receiptNo: '', note: '' };
assert.deepStrictEqual(paymentErrors(pay, 2084, '2026-12-06'), {});
assert.strictEqual(paymentErrors({ ...pay, amount: 3000 }, 2084, '2026-12-06').amount, '金額超過未繳餘額 2,084 元');
assert.ok(paymentErrors({ ...pay, amount: 0 }, 2084, '2026-12-06').amount);
assert.ok(paymentErrors({ ...pay, amount: 10.5 }, 2084, '2026-12-06').amount);
assert.ok(paymentErrors({ ...pay, paidOn: '2026-12-07' }, 2084, '2026-12-06').paidOn);
assert.ok(paymentErrors({ ...pay, method: 'card' }, 2084, '2026-12-06').method);

const rate = { effectiveMonth: '2027-01', unitPricePerPing: 65.5, dueDay: 10 };
assert.deepStrictEqual(settingErrors(rate, '2026-12'), {});
assert.ok(settingErrors({ ...rate, effectiveMonth: '2026-11' }, '2026-12').effectiveMonth);
assert.ok(settingErrors({ ...rate, unitPricePerPing: 65.555 }, '2026-12').unitPricePerPing);
assert.ok(settingErrors({ ...rate, dueDay: 29 }, '2026-12').dueDay);
assert.deepStrictEqual(settingErrors({ ...rate, unitPricePerPing: 0 }, '2026-12'), {});

assert.deepStrictEqual(householdPayload({ mode: 'area', fixedAmount: 500, items: [{ itemId: '2', quantity: 2 }, { itemId: '', quantity: 1 }], note: '' }),
  { fixedAmount: null, items: [{ itemId: 2, quantity: 2 }], note: null });
assert.strictEqual(householdPayload({ mode: 'exempt', items: [] }).fixedAmount, 0);
assert.strictEqual(householdPayload({ mode: 'fixed', fixedAmount: 5000, items: [] }).fixedAmount, 5000);
assert.ok(householdErrors({ mode: 'fixed', fixedAmount: '', items: [] }).fixedAmount);
assert.strictEqual(householdErrors({ mode: 'area', items: [{ itemId: '2', quantity: 1 }, { itemId: '2', quantity: 1 }] }).items, '同一個項目只能設定一次');
assert.strictEqual(householdErrors({ mode: 'area', items: [{ itemId: '2', quantity: 21 }] }).items, '數量需為 1～20');
assert.deepStrictEqual(householdErrors({ mode: 'exempt', items: [] }), {});

assert.strictEqual(percent(89.84), '89.8%');

console.log('fees tests passed');
