const assert = require('assert');
const { toEditorHtml, toApiHtml, periodLabel } = require('../src/utils/announcement');
const { buildMonthGrid, eventDateRange, eventsByDate, weekdayIndex } = require('../src/utils/calendar');

const HOST = 'http://localhost:5168';

// Content image URLs: relative for the API, absolute in the editor
const apiHtml = '<p>停水</p><p><img src="/api/v1/admin/files/announcement/2026/10/x.jpg?exp=1&amp;sig=abc" alt="圖"></p>';
const editorHtml = toEditorHtml(apiHtml, HOST);
assert.strictEqual(editorHtml, '<p>停水</p><p><img src="http://localhost:5168/api/v1/admin/files/announcement/2026/10/x.jpg?exp=1&amp;sig=abc" alt="圖"></p>');
assert.strictEqual(toApiHtml(editorHtml, HOST), apiHtml);
assert.strictEqual(toApiHtml(editorHtml, HOST + '/'), apiHtml);
// Other images and links are left alone
const external = '<p><a href="http://localhost:5168/api/v1/admin/files/x">x</a><img src="https://example.com/a.png"></p>';
assert.strictEqual(toEditorHtml(external, HOST), external);
assert.strictEqual(toApiHtml(external, HOST), external);
// Empty editor
assert.strictEqual(toApiHtml('<p></p>', HOST), '');
assert.strictEqual(toEditorHtml(null, HOST), '');

assert.strictEqual(periodLabel('2026-10-27', '2026-11-03'), '10/27 ~ 11/03');
assert.strictEqual(periodLabel('2026-10-15', null), '10/15 ~ —');

// Month grid, Monday first. October 2026 starts on a Thursday and ends on a Saturday.
assert.strictEqual(weekdayIndex('2026-10-01'), 3);
const october = buildMonthGrid(2026, 10);
assert.strictEqual(october.from, '2026-09-28');
assert.strictEqual(october.to, '2026-11-01');
assert.strictEqual(october.weeks.length, 5);
assert.deepStrictEqual(october.weeks[0], ['2026-09-28', '2026-09-29', '2026-09-30', '2026-10-01', '2026-10-02', '2026-10-03', '2026-10-04']);
assert.strictEqual(october.monthPrefix, '2026-10');
// February 2027 starts on a Monday
assert.strictEqual(buildMonthGrid(2027, 2).from, '2027-02-01');
// December rolls into next year
assert.strictEqual(buildMonthGrid(2026, 12).to, '2027-01-03');

// Event ranges in Taiwan dates
assert.deepStrictEqual(eventDateRange({ allDay: true, startDate: '2026-10-28', endDate: null }), { start: '2026-10-28', end: '2026-10-28' });
assert.deepStrictEqual(
  eventDateRange({ allDay: false, startAt: '2026-10-27T17:00:00Z', endAt: '2026-10-27T18:00:00Z' }),
  { start: '2026-10-28', end: '2026-10-28' } // 01:00–02:00 Taiwan time the next day
);

const events = [
  { id: 1, allDay: false, startAt: '2026-10-27T01:00:00Z', endAt: '2026-10-27T03:00:00Z' },
  { id: 2, allDay: true, startDate: '2026-10-27', endDate: '2026-10-29' },
  { id: 3, allDay: true, startDate: '2026-09-25', endDate: '2026-09-29' }, // starts before the grid
];
const byDate = eventsByDate(events, october.from, october.to);
assert.deepStrictEqual(byDate['2026-10-27'].map((e) => e.id), [2, 1]); // all-day first
assert.deepStrictEqual(byDate['2026-10-29'].map((e) => e.id), [2]);
assert.deepStrictEqual(byDate['2026-09-28'].map((e) => e.id), [3]);
assert.strictEqual(byDate['2026-09-25'], undefined);

console.log('announcement and calendar tests passed');
