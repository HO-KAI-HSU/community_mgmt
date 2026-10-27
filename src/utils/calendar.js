// Month view helpers for the community calendar (stage A spec section 12).
// Weeks start on Monday. Dates are "yyyy-MM-dd" Taiwan dates.
const { formatTaipeiDate, shiftDate } = require('./datetime');

const CATEGORY_LABELS = {
  maintenance: '維修保養',
  event: '活動',
  meeting: '會議',
  outage: '停水停電',
  other: '其他',
};

const CATEGORY_ICONS = {
  maintenance: 'fas fa-tools',
  event: 'fas fa-star',
  meeting: 'fas fa-users',
  outage: 'fas fa-tint-slash',
  other: 'fas fa-circle',
};

function pad(value) {
  return String(value).padStart(2, '0');
}

function dateText(year, month, day) {
  const d = new Date(Date.UTC(year, month - 1, day));
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
}

// 0 = Monday ... 6 = Sunday
function weekdayIndex(text) {
  const d = new Date(`${text}T00:00:00Z`);
  return (d.getUTCDay() + 6) % 7;
}

// Weeks (arrays of 7 dates) covering the whole month, Monday first.
function buildMonthGrid(year, month) {
  const first = dateText(year, month, 1);
  const last = dateText(year, month + 1, 0);
  const start = shiftDate(first, -weekdayIndex(first));
  const end = shiftDate(last, 6 - weekdayIndex(last));
  const weeks = [];
  let cursor = start;
  while (cursor <= end) {
    const week = [];
    for (let i = 0; i < 7; i += 1) {
      week.push(cursor);
      cursor = shiftDate(cursor, 1);
    }
    weeks.push(week);
  }
  return { from: start, to: end, weeks, monthPrefix: first.slice(0, 7) };
}

// First and last Taiwan date an event covers.
function eventDateRange(event) {
  if (event.allDay) {
    const startDate = event.startDate;
    return { start: startDate, end: event.endDate || startDate };
  }
  const start = formatTaipeiDate(event.startAt);
  const end = formatTaipeiDate(event.endAt) || start;
  return { start, end };
}

// { "yyyy-MM-dd": [event, ...] } for the dates in [from, to]; all-day events first, then by start time.
function eventsByDate(events, from, to) {
  const result = {};
  (events || []).forEach((event) => {
    const range = eventDateRange(event);
    if (!range.start) {
      return;
    }
    let day = range.start < from ? from : range.start;
    const last = range.end > to ? to : range.end;
    while (day <= last) {
      (result[day] = result[day] || []).push(event);
      day = shiftDate(day, 1);
    }
  });
  Object.keys(result).forEach((day) => {
    result[day].sort((a, b) => {
      if (a.allDay !== b.allDay) {
        return a.allDay ? -1 : 1;
      }
      return String(a.startAt || a.startDate).localeCompare(String(b.startAt || b.startDate));
    });
  });
  return result;
}

module.exports = { CATEGORY_LABELS, CATEGORY_ICONS, buildMonthGrid, eventDateRange, eventsByDate, weekdayIndex };
