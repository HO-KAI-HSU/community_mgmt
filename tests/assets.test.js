const assert = require('assert');
const { buildChangePayload, validateChange, formatMoney } = require('../src/utils/assets');

// Payloads only carry the fields each change type uses
assert.deepStrictEqual(buildChangePayload('repair', { cost: '85000', reason: '更換鋼索', toStatus: 'in_stock', toAreaId: '5' }), {
  type: 'repair', cost: 85000, reason: '更換鋼索',
});
assert.deepStrictEqual(buildChangePayload('repair_done', { cost: '', reason: '', toStatus: '' }), { type: 'repair_done', toStatus: 'in_use' });
assert.deepStrictEqual(buildChangePayload('activate', { toStatus: 'in_stock' }), { type: 'activate', toStatus: 'in_stock' });
assert.deepStrictEqual(buildChangePayload('transfer', { toAreaId: '7', cost: '10' }), { type: 'transfer', toAreaId: 7 });
assert.deepStrictEqual(buildChangePayload('dispose_approve', {}), { type: 'dispose_approve' });

// Required reason
assert.deepStrictEqual(validateChange('faulty', { reason: '' }), { reason: '請填寫原因' });
assert.deepStrictEqual(validateChange('dispose_request', { reason: '老舊' }), {});
assert.deepStrictEqual(validateChange('dispose_reject', {}), { reason: '請填寫原因' });
assert.deepStrictEqual(validateChange('idle', {}), {});
// Cost range
assert.deepStrictEqual(validateChange('repair', { cost: '-1' }), { cost: '費用需為 0～999,999,999 的整數' });
assert.deepStrictEqual(validateChange('repair', { cost: '12.5' }), { cost: '費用需為 0～999,999,999 的整數' });
assert.deepStrictEqual(validateChange('repair', { cost: '' }), {});
// Transfer needs a different area
assert.deepStrictEqual(validateChange('transfer', { toAreaId: '' }, 5), { toAreaId: '請選擇調撥到的區域' });
assert.deepStrictEqual(validateChange('transfer', { toAreaId: '5' }, 5), { toAreaId: '不可與目前區域相同' });
assert.deepStrictEqual(validateChange('transfer', { toAreaId: '6' }, 5), {});

assert.strictEqual(formatMoney(1200000), 'NT$1,200,000');
assert.strictEqual(formatMoney(0), 'NT$0');
assert.strictEqual(formatMoney(null), '—');

console.log('assets test passed');
