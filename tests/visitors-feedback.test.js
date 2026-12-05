const assert = require('assert');
const { householdText, canEditVisitor, canUndoLeave, leaveConfirmText, visitorFormErrors } = require('../src/utils/visitors');
const { canSetImprovement, canReply, visibleMessages, replyError, hoursText } = require('../src/utils/feedback');

// Visitors
assert.strictEqual(householdText({ household: { householdUid: 'A-12F-1', label: 'A 棟 12F-1' } }), 'A 棟 12F-1');
assert.strictEqual(householdText({ household: null }), '無特定對象');
assert.strictEqual(canEditVisitor({ status: 'arrived' }), true);
assert.strictEqual(canEditVisitor({ status: 'cancelled' }), false);
assert.strictEqual(canEditVisitor({ status: 'no_show' }), false);

// undo-leave: left today (Taiwan date) only. 2026-12-05T17:00Z is 12-06 01:00 in Taiwan.
assert.strictEqual(canUndoLeave({ status: 'left', leftAt: '2026-12-05T17:00:00Z' }, '2026-12-06'), true);
assert.strictEqual(canUndoLeave({ status: 'left', leftAt: '2026-12-05T15:00:00Z' }, '2026-12-06'), false);
assert.strictEqual(canUndoLeave({ status: 'arrived', leftAt: null }, '2026-12-06'), false);

assert.strictEqual(leaveConfirmText({ visitorName: '林先生', accessCardNo: 'V-08' }), '林先生 離開？\n請收回門禁卡 V-08。');
assert.strictEqual(leaveConfirmText({ visitorName: '林先生', accessCardNo: null }), '林先生 離開？');

const desk = { visitorName: '林先生', phone: '0912345678', peopleCount: 2, purposeType: 'visit', reason: '', idType: 'national_id', idLast4: '1234', accessCardNo: 'V-08', note: '' };
assert.deepStrictEqual(visitorFormErrors(desk), {});
assert.ok(visitorFormErrors({ ...desk, visitorName: '' }).visitorName);
assert.ok(visitorFormErrors({ ...desk, purposeType: 'x' }).purposeType);
assert.ok(visitorFormErrors({ ...desk, peopleCount: 0 }).peopleCount);
assert.ok(visitorFormErrors({ ...desk, peopleCount: 51 }).peopleCount);
assert.strictEqual(visitorFormErrors({ ...desk, idLast4: '12' }).idLast4, '證件號碼請輸入後 4 碼');
assert.ok(visitorFormErrors({ ...desk, idType: '' }).idType);
assert.deepStrictEqual(visitorFormErrors({ ...desk, idType: '', idLast4: '' }), {});
// arrive checks only the arrival fields
assert.deepStrictEqual(visitorFormErrors({ peopleCount: 1, idLast4: 'A123', idType: 'passport' }, 'arrive'), {});

// Feedback
assert.strictEqual(canSetImprovement('resolved'), true);
assert.strictEqual(canSetImprovement('closed'), true);
assert.strictEqual(canSetImprovement('in_progress'), false);
assert.strictEqual(canReply('closed'), false);
assert.strictEqual(canReply('resolved'), true);
assert.deepStrictEqual(visibleMessages([{ id: 0, authorType: 'resident' }, { id: 1, authorType: 'internal' }, { id: 2, authorType: 'staff' }]).map((m) => m.id), [0, 2]);
assert.strictEqual(replyError('', []), '請輸入回覆內容或附上照片');
assert.strictEqual(replyError('', [{}]), '');
assert.strictEqual(replyError('好', [{}, {}, {}, {}]), '照片最多 3 張');
assert.strictEqual(replyError('x'.repeat(1001), []), '回覆最多 1000 字');
assert.strictEqual(hoursText(18.54), '18.5 小時');
assert.strictEqual(hoursText(null), '—');

console.log('visitors and feedback tests passed');
