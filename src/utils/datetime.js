// Time helpers for the admin API.
// The API returns UTC ISO strings ending in "Z"; the UI shows Taiwan time (UTC+8, no daylight saving).
// Date-only fields (yyyy-MM-dd) are already Taiwan dates and are shown as-is.

const TAIPEI_OFFSET_MS = 8 * 60 * 60 * 1000;
const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;
const HAS_ZONE = /(Z|[+-]\d{2}:?\d{2})$/i;

function pad(value) {
  return String(value).padStart(2, '0');
}

// Turns an API value into a Date. Strings without a zone are read as UTC
// (the legacy endpoints send UTC without the "Z").
function parseApiDateTime(value) {
  if (value === null || value === undefined || value === '') {
    return null;
  }
  if (value instanceof Date) {
    return isNaN(value.getTime()) ? null : value;
  }
  const text = String(value).trim();
  if (DATE_ONLY.test(text)) {
    return null;
  }
  const normalized = text.replace(' ', 'T');
  const date = new Date(HAS_ZONE.test(normalized) ? normalized : `${normalized}Z`);
  return isNaN(date.getTime()) ? null : date;
}

// Taiwan wall-clock parts of a Date.
function toTaipeiParts(date) {
  const shifted = new Date(date.getTime() + TAIPEI_OFFSET_MS);
  return {
    year: shifted.getUTCFullYear(),
    month: pad(shifted.getUTCMonth() + 1),
    day: pad(shifted.getUTCDate()),
    hour: pad(shifted.getUTCHours()),
    minute: pad(shifted.getUTCMinutes()),
  };
}

// "2026-10-27T02:30:00Z" -> "2026-10-27 10:30". Empty or invalid -> fallback.
function formatTaipeiDateTime(value, fallback = '') {
  const date = parseApiDateTime(value);
  if (!date) {
    return fallback;
  }
  const p = toTaipeiParts(date);
  return `${p.year}-${p.month}-${p.day} ${p.hour}:${p.minute}`;
}

// UTC timestamp -> Taiwan date "yyyy-MM-dd"; a date-only string is returned unchanged.
function formatTaipeiDate(value, fallback = '') {
  if (typeof value === 'string' && DATE_ONLY.test(value.trim())) {
    return value.trim();
  }
  const date = parseApiDateTime(value);
  if (!date) {
    return fallback;
  }
  const p = toTaipeiParts(date);
  return `${p.year}-${p.month}-${p.day}`;
}

// UTC timestamp -> value for <input type="datetime-local"> in Taiwan time.
function toTaipeiInputValue(value) {
  const date = parseApiDateTime(value);
  if (!date) {
    return '';
  }
  const p = toTaipeiParts(date);
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`;
}

// Taiwan wall-clock input ("2026-10-27T10:30" or "2026-10-27 10:30:15") -> UTC ISO string for the API.
function taipeiInputToUtcIso(value) {
  if (!value) {
    return null;
  }
  const text = String(value).trim().replace(' ', 'T');
  const match = text.match(/^(\d{4}-\d{2}-\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?/);
  if (!match) {
    return null;
  }
  const seconds = match[4] || '00';
  const date = new Date(`${match[1]}T${match[2]}:${match[3]}:${seconds}+08:00`);
  return isNaN(date.getTime()) ? null : date.toISOString();
}

// Today's date in Taiwan, "yyyy-MM-dd".
function todayTaipeiDate(now = new Date()) {
  const p = toTaipeiParts(now);
  return `${p.year}-${p.month}-${p.day}`;
}

module.exports = {
  parseApiDateTime,
  formatTaipeiDateTime,
  formatTaipeiDate,
  toTaipeiInputValue,
  taipeiInputToUtcIso,
  todayTaipeiDate,
};
