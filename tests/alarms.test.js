const assert = require('assert');
const {
  levelText, statusText, statusBadge, canAcknowledge, canResolve, pointText, sourceText,
  isNewAlarm, manualAlarmErrors, isValidPointCode, parseIpList, isValidIpOrCidr, ipListError,
} = require('../src/utils/alarms');

assert.strictEqual(levelText(4), 'L4 災難');
assert.strictEqual(levelText(1), 'L1 低');

// Resolved by recovery reads 自動恢復.
assert.strictEqual(statusText({ status: 'resolved', resolution: 'auto', statusName: '已結案' }), '自動恢復');
assert.strictEqual(statusText({ status: 'resolved', resolution: 'manual', statusName: '已結案' }), '已結案');
assert.strictEqual(statusText({ status: 'open' }), '未處理');
assert.strictEqual(statusBadge({ status: 'resolved', resolution: 'auto' }), 'badge-success');

assert.strictEqual(canAcknowledge({ status: 'open' }), true);
assert.strictEqual(canAcknowledge({ status: 'acknowledged' }), false);
assert.strictEqual(canResolve({ status: 'acknowledged' }), true);
assert.strictEqual(canResolve({ status: 'resolved' }), false);

assert.strictEqual(pointText({ point: { pointCode: 'FA-B1-01', pointName: '消防受信總機' } }), '消防受信總機');
assert.strictEqual(pointText({ point: null, location: 'B2 車道' }), 'B2 車道');
assert.strictEqual(sourceText({ source: null }), '人工登錄');
assert.strictEqual(sourceText({ source: { id: 1, name: 'BA 系統' } }), 'BA 系統');

// latestId: first poll never counts; a larger id (or the first one after none) is new.
assert.strictEqual(isNewAlarm(undefined, 28), false);
assert.strictEqual(isNewAlarm(28, 28), false);
assert.strictEqual(isNewAlarm(28, 30), true);
assert.strictEqual(isNewAlarm(null, 5), true);
assert.strictEqual(isNewAlarm(28, null), false);
assert.strictEqual(isNewAlarm(30, 28), false); // newest one resolved

const now = Date.parse('2026-12-05T02:00:00Z');
const ok = { level: 3, message: '地下室積水', pointId: '', location: 'B2 車道', occurredAt: '2026-12-05T01:59:00Z', note: '' };
assert.deepStrictEqual(manualAlarmErrors(ok, now), {});
assert.ok(manualAlarmErrors({ ...ok, location: '' }, now).location);
assert.deepStrictEqual(manualAlarmErrors({ ...ok, location: '', pointId: 12 }, now), {});
assert.ok(manualAlarmErrors({ ...ok, message: '' }, now).message);
assert.ok(manualAlarmErrors({ ...ok, level: 5 }, now).level);
assert.ok(manualAlarmErrors({ ...ok, occurredAt: '2026-12-05T02:10:00Z' }, now).occurredAt);
assert.deepStrictEqual(manualAlarmErrors({ ...ok, occurredAt: null }, now), {});

assert.strictEqual(isValidPointCode('FA-B1-01'), true);
assert.strictEqual(isValidPointCode('a.b:c/d_e'), true);
assert.strictEqual(isValidPointCode('B1 消防'), false);
assert.strictEqual(isValidPointCode(''), false);

assert.deepStrictEqual(parseIpList('192.168.10.20\n10.0.0.0/24, ::1'), ['192.168.10.20', '10.0.0.0/24', '::1']);
assert.deepStrictEqual(parseIpList('  '), []);
assert.strictEqual(isValidIpOrCidr('192.168.10.20'), true);
assert.strictEqual(isValidIpOrCidr('10.0.0.0/24'), true);
assert.strictEqual(isValidIpOrCidr('2001:db8::/32'), true);
assert.strictEqual(isValidIpOrCidr('256.1.1.1'), false);
assert.strictEqual(isValidIpOrCidr('10.0.0.0/33'), false);
assert.strictEqual(isValidIpOrCidr('abc'), false);
assert.strictEqual(ipListError(['10.0.0.1', 'x']), '「x」不是正確的 IP 或 CIDR');
assert.strictEqual(ipListError(Array(21).fill('10.0.0.1')), 'IP 白名單最多 20 筆');
assert.strictEqual(ipListError([]), '');

console.log('alarms tests passed');
