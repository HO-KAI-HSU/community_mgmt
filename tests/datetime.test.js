const assert = require('assert');
const {
  parseApiDateTime,
  formatTaipeiDateTime,
  formatTaipeiDate,
  toTaipeiInputValue,
  taipeiInputToUtcIso,
  todayTaipeiDate,
  formatTaipeiDateTimeSeconds,
  shiftDate,
  daysBetweenInclusive,
} = require('../src/utils/datetime');
const { parseContentDispositionFilename } = require('../src/utils/download');

// UTC -> Taiwan display
assert.strictEqual(formatTaipeiDateTime('2026-10-27T02:30:00Z'), '2026-10-27 10:30');
assert.strictEqual(formatTaipeiDateTime('2026-10-27T18:05:00Z'), '2026-10-28 02:05');
assert.strictEqual(formatTaipeiDateTime('2026-10-27T02:30:00+00:00'), '2026-10-27 10:30');
// Taiwan time with an offset (patrol task/statistic times) keeps its clock time
assert.strictEqual(formatTaipeiDateTime('2026-10-28T10:00:00+08:00'), '2026-10-28 10:00');
assert.strictEqual(formatTaipeiDateTime('2026-10-28T00:30:00+08:00'), '2026-10-28 00:30');
// Legacy strings without a zone are read as UTC
assert.strictEqual(formatTaipeiDateTime('2026-10-27T02:30:00'), '2026-10-27 10:30');
assert.strictEqual(formatTaipeiDateTime('2026-10-27 02:30:00'), '2026-10-27 10:30');
assert.strictEqual(formatTaipeiDateTime('2026-10-27T02:30:00.1234567Z'), '2026-10-27 10:30');
// Empty and invalid values
assert.strictEqual(formatTaipeiDateTime(null), '');
assert.strictEqual(formatTaipeiDateTime('', '-'), '-');
assert.strictEqual(formatTaipeiDateTime('not a date', '-'), '-');
assert.strictEqual(parseApiDateTime('2026-10-27'), null);

// Dates
assert.strictEqual(formatTaipeiDate('2026-10-27T17:00:00Z'), '2026-10-28');
assert.strictEqual(formatTaipeiDate('2026-11-03'), '2026-11-03');
assert.strictEqual(formatTaipeiDate(undefined, '—'), '—');

// datetime-local round trip
assert.strictEqual(toTaipeiInputValue('2026-10-30T11:30:00Z'), '2026-10-30T19:30');
assert.strictEqual(taipeiInputToUtcIso('2026-10-30T19:30'), '2026-10-30T11:30:00.000Z');
assert.strictEqual(taipeiInputToUtcIso('2026-10-28 07:15:30'), '2026-10-27T23:15:30.000Z');
assert.strictEqual(taipeiInputToUtcIso(''), null);
assert.strictEqual(taipeiInputToUtcIso('bad'), null);

// Today in Taiwan crosses midnight before UTC does
assert.strictEqual(todayTaipeiDate(new Date('2026-10-27T16:30:00Z')), '2026-10-28');
assert.strictEqual(todayTaipeiDate(new Date('2026-10-27T15:59:00Z')), '2026-10-27');

// Seconds, date arithmetic
assert.strictEqual(formatTaipeiDateTimeSeconds('2026-10-27T02:12:00.123Z'), '2026-10-27 10:12:00');
assert.strictEqual(formatTaipeiDateTimeSeconds('2026-10-27T15:59:59Z'), '2026-10-27 23:59:59');
assert.strictEqual(shiftDate('2026-10-27', -6), '2026-10-21');
assert.strictEqual(shiftDate('2026-03-01', -1), '2026-02-28');
assert.strictEqual(shiftDate('2026-12-31', 1), '2027-01-01');
assert.strictEqual(shiftDate('bad', 1), '');
assert.strictEqual(daysBetweenInclusive('2026-10-27', '2026-10-27'), 1);
assert.strictEqual(daysBetweenInclusive('2026-10-01', '2026-10-31'), 31);
assert.strictEqual(daysBetweenInclusive('2026-10-02', '2026-10-01'), 0);

// Content-Disposition
assert.strictEqual(
  parseContentDispositionFilename("attachment; filename=announcement_202610271030.xlsx; filename*=UTF-8''%E5%85%AC%E5%91%8A_202610271030.xlsx"),
  '公告_202610271030.xlsx'
);
assert.strictEqual(parseContentDispositionFilename('attachment; filename="audit_202610271030.xlsx"'), 'audit_202610271030.xlsx');
assert.strictEqual(parseContentDispositionFilename('attachment; filename=plain.xlsx'), 'plain.xlsx');
assert.strictEqual(parseContentDispositionFilename(undefined), '');

console.log('datetime and download tests passed');
