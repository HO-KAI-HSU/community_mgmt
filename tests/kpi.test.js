const assert = require('assert');
const { valueText, delta, sparkline, basisText, signageOffline, completionText, pages } = require('../src/utils/kpi');

assert.strictEqual(valueText(96.24, '%'), '96.2%');
assert.strictEqual(valueText(1.6, '天'), '1.6 天');
assert.strictEqual(valueText(null, '%'), '—');

// Higher is better: up is good. Lower is better: down is good.
assert.deepStrictEqual(delta({ value: 96.2, previousValue: 95.4, unit: '%', betterWhen: 'higher' }), { text: '+0.8 個百分點', direction: 'up', good: true });
assert.deepStrictEqual(delta({ value: 1.4, previousValue: 1.6, unit: '天', betterWhen: 'lower' }), { text: '−0.2 天', direction: 'down', good: true });
assert.deepStrictEqual(delta({ value: 50, previousValue: 42, unit: '分', betterWhen: 'lower' }), { text: '+8 分', direction: 'up', good: false });
assert.deepStrictEqual(delta({ value: 5, previousValue: 5, unit: '%', betterWhen: 'higher' }), { text: '持平', direction: 'flat', good: null });
assert.strictEqual(delta({ value: 5, previousValue: null }), null);

const spark = sparkline([{ label: '1', value: 10 }, { label: '2', value: null }, { label: '3', value: 20 }, { label: '4', value: 15 }], 100, 40, 0);
assert.strictEqual(spark.points.length, 4);
assert.strictEqual(spark.points[1].y, null);
assert.deepStrictEqual(spark.segments, ['0,40', '66.7,0 100,20']);
assert.deepStrictEqual(sparkline([], 100, 40).segments, []);
// A flat series stays inside the box.
assert.ok(sparkline([{ value: 3 }, { value: 3 }], 100, 40, 0).points.every((p) => p.y > 0 && p.y < 40));

assert.strictEqual(basisText({ sampleCount: 37, numerator: null }), '依 37 件計算');
assert.strictEqual(basisText({ sampleCount: null, numerator: 1520, denominator: 1580 }), '1520 / 1580');

const now = Date.parse('2026-12-06T10:00:00Z');
assert.strictEqual(signageOffline('2026-12-06T09:30:00Z', now), false);
assert.strictEqual(signageOffline('2026-12-06T08:30:00Z', now), true);
assert.strictEqual(signageOffline(null, now), true);

assert.strictEqual(completionText({ doneCount: 3, totalCount: 5 }), '3/5');
assert.deepStrictEqual(pages([1, 2, 3, 4, 5, 6, 7], 6), [[1, 2, 3, 4, 5, 6], [7]]);

console.log('kpi tests passed');
