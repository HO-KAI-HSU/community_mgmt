const assert = require('assert');
const { waitingText, isWaiting, returnRegisterErrors, parseBatchLines, daysText, TAB_STATUSES } = require('../src/utils/logistics');
const { usageParams, overtimeText, usageStatusText, canCheckIn, canUndoCheckout, maxPeopleText } = require('../src/utils/facilityUsage');

// Packages
assert.strictEqual(TAB_STATUSES.waiting, 'arrival,overdue');
assert.strictEqual(isWaiting('overdue'), true);
assert.strictEqual(isWaiting('return-requested'), false);
assert.strictEqual(waitingText({ status: 'arrival', waitingDays: 0 }), '今天到件');
assert.strictEqual(waitingText({ status: 'overdue', waitingDays: 5 }), '待領 5 天');
assert.strictEqual(waitingText({ status: 'pick-up', waitingDays: null }), '');

assert.deepStrictEqual(returnRegisterErrors({ carrier: '黑貓', trackingNumber: 'R-1' }), {});
assert.ok(returnRegisterErrors({ carrier: '' }).carrier);
assert.ok(returnRegisterErrors({ carrier: 'x'.repeat(31) }).carrier);

const batch = parseBatchLines('A-12F-1, 紙箱, 7731002, 黑貓, 王小美\n\nB-3F-2，信封\n, 沒有戶別', { logisticsType: '一般包裹', temperature: 'chilled', storageLocation: '' });
assert.strictEqual(batch.items.length, 2);
assert.deepStrictEqual(batch.items[0], { householdUid: 'A-12F-1', logisticsType: '一般包裹', logisticsThingsName: '紙箱', trackingNumber: '7731002', logisticsSender: '黑貓', recipientName: '王小美', temperature: 'chilled' });
assert.deepStrictEqual(batch.items[1], { householdUid: 'B-3F-2', logisticsType: '一般包裹', logisticsThingsName: '信封', temperature: 'chilled' });
assert.deepStrictEqual(batch.errors, ['第 4 行沒有戶別']);
assert.deepStrictEqual(parseBatchLines(Array(51).fill('A-1').join('\n')).errors, ['一次最多 50 筆']);
assert.strictEqual(daysText(1.64), '1.6 天');
assert.strictEqual(daysText(null), '—');

// Facility usage
assert.deepStrictEqual(usageParams('in_use', '2026-12-06'), { status: 'in_use' });
assert.deepStrictEqual(usageParams('auto', '2026-12-06'), { status: 'auto', date: '2026-12-06' });
assert.deepStrictEqual(usageParams('no_show', '2026-12-06'), { status: 'no_show', date: '2026-12-06' });
assert.deepStrictEqual(usageParams('history', '2026-12-06', { from: '2026-12-01', to: '2026-12-06', status: '' }), { from: '2026-12-01', to: '2026-12-06' });
assert.strictEqual(overtimeText(0), '');
assert.strictEqual(overtimeText(25), '已超時 25 分');
assert.strictEqual(overtimeText(75), '已超時 1 小時 15 分');
assert.strictEqual(usageStatusText({ status: 'completed', checkoutType: 'auto' }), '未離場');
assert.strictEqual(usageStatusText({ status: 'completed', checkoutType: 'resident' }), '已結束');

const slot = { status: 'approved', startedAt: '2026-12-06T10:00:00Z', endAt: '2026-12-06T11:00:00Z' };
assert.strictEqual(canCheckIn(slot, Date.parse('2026-12-06T09:44:00Z')), false);
assert.strictEqual(canCheckIn(slot, Date.parse('2026-12-06T09:45:00Z')), true);
assert.strictEqual(canCheckIn(slot, Date.parse('2026-12-06T11:00:00Z')), false);
assert.strictEqual(canCheckIn({ ...slot, status: 'pending' }, Date.parse('2026-12-06T10:00:00Z')), false);

const done = { status: 'completed', checkoutType: 'staff', endAt: '2026-12-06T11:00:00Z' };
assert.strictEqual(canUndoCheckout(done, Date.parse('2026-12-06T10:30:00Z')), true);
assert.strictEqual(canUndoCheckout(done, Date.parse('2026-12-06T11:00:00Z')), false);
assert.strictEqual(canUndoCheckout({ ...done, checkoutType: 'auto' }, Date.parse('2026-12-06T10:30:00Z')), false);
assert.strictEqual(maxPeopleText(null), '不限');
assert.strictEqual(maxPeopleText(6), '6 人');

console.log('logistics and facility tests passed');
