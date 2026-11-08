// Household labels and owner share arithmetic (stage B-4, spec 11).
// Shares are exact fractions: numerator / denominator, positive integers, numerator ≤ denominator.

const TYPE_LABELS = { owner_occupied: '區權戶自住', rented: '出租', vacant: '空戶' };
const ACCOUNT_STATUS_LABELS = { active: '已開通', pending: '待開通', disabled: '停用' };

function gcd(a, b) {
  let x = Math.abs(a);
  let y = Math.abs(b);
  while (y) {
    [x, y] = [y, x % y];
  }
  return x || 1;
}

function simplify(n, d) {
  const g = gcd(n, d);
  return { n: n / g, d: d / g };
}

// Sum of [{ shareNumerator, shareDenominator }] as an exact fraction { n, d }.
function sumShares(owners) {
  return (owners || []).reduce((acc, o) => {
    const n = Number(o.shareNumerator) || 0;
    const d = Number(o.shareDenominator) || 1;
    return simplify(acc.n * d + n * acc.d, acc.d * d);
  }, { n: 0, d: 1 });
}

// "1/2", "1" or "0"
function fractionText({ n, d }) {
  if (n === 0) return '0';
  if (n === d) return '1';
  return `${n}/${d}`;
}

// What is left to assign (1 − sum), never below 0. { n, d, over: true } when the sum exceeds 1.
function remainingShare(owners) {
  const total = sumShares(owners);
  const left = simplify(total.d - total.n, total.d);
  return left.n < 0 ? { n: 0, d: 1, over: true } : { ...left, over: false };
}

// Would adding/replacing this share push the household past 1?
function exceedsOne(otherOwners, numerator, denominator) {
  const total = sumShares([...(otherOwners || []), { shareNumerator: numerator, shareDenominator: denominator }]);
  return total.n > total.d;
}

// "0.8123%"; null -> fallback
function ratioText(value, fallback = '—') {
  return value === null || value === undefined ? fallback : `${Number(value).toFixed(4)}%`;
}

module.exports = { TYPE_LABELS, ACCOUNT_STATUS_LABELS, sumShares, fractionText, remainingShare, exceedsOne, ratioText };
