const assert = require('assert');
const {
  normalizeProxyName, proxyTotals, exceedsProxyLimit, percentText, thresholdText, thresholdList, voteTotalsError, countedRatio,
} = require('../src/utils/meetings');

// Proxy names: full-width, spaces and case don't matter.
assert.strictEqual(normalizeProxyName(' 林 小姐 '), '林小姐');
assert.strictEqual(normalizeProxyName('ＡＢＣ　ｄ'), 'abcd');
assert.strictEqual(normalizeProxyName(null), '');

const attendees = [
  { id: 1, attendanceStatus: 'proxy', proxyName: '林小姐', ownershipRatio: 0.5 },
  { id: 2, attendanceStatus: 'proxy', proxyName: '林 小姐', ownershipRatio: 0.4 },
  { id: 3, attendanceStatus: 'left', proxyName: '林小姐', ownershipRatio: 0.3 },
  { id: 4, attendanceStatus: 'proxy', proxyName: '王先生', ownershipRatio: 1 },
  { id: 5, attendanceStatus: 'absent', proxyName: null, ownershipRatio: 2 },
];
const lin = proxyTotals(attendees, '林小姐');
assert.strictEqual(lin.households, 2);
assert.ok(Math.abs(lin.ratio - 0.9) < 1e-9);
assert.deepStrictEqual(proxyTotals(attendees, ''), { households: 0, ratio: 0 });
assert.strictEqual(proxyTotals(attendees, '林小姐', 1).households, 1);

// 10 households, 100%: limit is 2 households and 20%.
assert.strictEqual(exceedsProxyLimit({ households: 1, ratio: 5 }, 5, 10, 100, 0.2), false);
assert.strictEqual(exceedsProxyLimit({ households: 2, ratio: 5 }, 5, 10, 100, 0.2), true);
assert.strictEqual(exceedsProxyLimit({ households: 0, ratio: 15 }, 6, 10, 100, 0.2), true);
assert.strictEqual(exceedsProxyLimit({ households: 0, ratio: 0 }, 1, 3, 100, 0.2), true); // dev: 3 households
assert.strictEqual(exceedsProxyLimit({ households: 0, ratio: 0 }, 1, 3, 100, 1), false);

assert.strictEqual(percentText(54.2), '54.2%');
assert.strictEqual(percentText(0.81234, 4), '0.8123%');
assert.strictEqual(percentText(null), '—');

assert.strictEqual(thresholdText({ householdRequired: 50, ratioRequired: 50, inclusive: false }), '人數與持分都需超過 50%');
assert.strictEqual(thresholdText({ householdRequired: 66.67, ratioRequired: 66.67, inclusive: true }), '人數與持分都需達 66.67% 以上');
assert.strictEqual(thresholdText({ householdRequired: 20, ratioRequired: 25, inclusive: true }), '人數需達 20% 以上，持分需達 25% 以上');

assert.strictEqual(thresholdText({ householdRequired: 20, ratioRequired: 20, inclusive: true, minHouseholds: 3 }), '出席需 3 戶以上，且人數與持分都需達 20% 以上');
const q = { cappedHouseholds: [{ householdUid: 'A-3', countedRatio: 20 }] };
assert.strictEqual(countedRatio({ householdUid: 'A-3', ownershipRatio: 38.8 }, q), 20);
assert.strictEqual(countedRatio({ householdUid: 'B-1', ownershipRatio: 5 }, q), 5);
assert.strictEqual(countedRatio({ householdUid: 'B-1', ownershipRatio: 5 }, null), 5);
assert.deepStrictEqual(thresholdList({ special: { met: true }, ordinary: { met: false } }).map((t) => t.key), ['ordinary', 'special']);
assert.deepStrictEqual(thresholdList({ reconvened: { met: true } }).map((t) => t.key), ['reconvened']);
assert.deepStrictEqual(thresholdList(null), []);

const vote = { approveHouseholds: 2, approveRatio: 40, rejectHouseholds: 1, rejectRatio: 10 };
assert.strictEqual(voteTotalsError(vote, 3, 50), '');
assert.match(voteTotalsError(vote, 2, 50), /出席戶數/);
assert.match(voteTotalsError(vote, 3, 45), /出席持分/);
assert.match(voteTotalsError({ ...vote, approveRatio: '' }, 3, 50), /請填寫/);
assert.match(voteTotalsError({ ...vote, approveHouseholds: 1.5 }, 3, 50), /整數/);

console.log('meetings tests passed');
