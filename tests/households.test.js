const assert = require('assert');
const { sumShares, fractionText, remainingShare, exceedsOne, ratioText } = require('../src/utils/households');

const half = { shareNumerator: 1, shareDenominator: 2 };
const third = { shareNumerator: 1, shareDenominator: 3 };

assert.deepStrictEqual(sumShares([]), { n: 0, d: 1 });
assert.deepStrictEqual(sumShares([half, half]), { n: 1, d: 1 });
assert.deepStrictEqual(sumShares([half, third]), { n: 5, d: 6 });
assert.strictEqual(fractionText(sumShares([half, third])), '5/6');
assert.strictEqual(fractionText(sumShares([half, half])), '1');
assert.strictEqual(fractionText({ n: 0, d: 1 }), '0');

assert.deepStrictEqual(remainingShare([half, third]), { n: 1, d: 6, over: false });
assert.deepStrictEqual(remainingShare([half, half]), { n: 0, d: 1, over: false });
assert.deepStrictEqual(remainingShare([half, half, third]), { n: 0, d: 1, over: true });
assert.deepStrictEqual(remainingShare([]), { n: 1, d: 1, over: false });

assert.strictEqual(exceedsOne([half, half], 1, 3), true);
assert.strictEqual(exceedsOne([half], 1, 2), false);
assert.strictEqual(exceedsOne([half, third], 1, 6), false);
assert.strictEqual(exceedsOne([half, third], 2, 6), true);

assert.strictEqual(ratioText(0.8123), '0.8123%');
assert.strictEqual(ratioText(33.3), '33.3000%');
assert.strictEqual(ratioText(null), '—');

console.log('households test passed');
