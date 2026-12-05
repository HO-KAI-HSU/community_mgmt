// Alarm labels, summary polling and form checks (stage B-6, spec 13).

const LEVEL_LABELS = { 1: '低', 2: '中', 3: '高', 4: '災難' };
// L1 grey, L2 yellow, L3 orange, L4 red (wireframe 8.1).
const LEVEL_BADGES = { 1: 'badge-secondary', 2: 'badge-warning', 3: 'bg-orange', 4: 'badge-danger' };
const STATUS_LABELS = { open: '未處理', acknowledged: '已確認', resolved: '已結案' };
const STATUS_BADGES = { open: 'badge-danger', acknowledged: 'badge-warning', resolved: 'badge-secondary' };

function levelText(level) {
  return LEVEL_LABELS[level] ? `L${level} ${LEVEL_LABELS[level]}` : `L${level}`;
}

// Resolved by recovery reads 自動恢復 (wireframe 8.1).
function statusText(alarm) {
  if (!alarm) return '';
  if (alarm.status === 'resolved' && alarm.resolution === 'auto') return '自動恢復';
  return alarm.statusName || STATUS_LABELS[alarm.status] || alarm.status;
}

function statusBadge(alarm) {
  if (alarm && alarm.status === 'resolved' && alarm.resolution === 'auto') return 'badge-success';
  return STATUS_BADGES[alarm && alarm.status] || 'badge-light';
}

// Only open can be acknowledged; open and acknowledged can be resolved; notes always.
function canAcknowledge(alarm) {
  return !!alarm && alarm.status === 'open';
}
function canResolve(alarm) {
  return !!alarm && (alarm.status === 'open' || alarm.status === 'acknowledged');
}

// "B1 消防受信" / location for manual entries without a point.
function pointText(alarm) {
  if (!alarm) return '';
  const p = alarm.point;
  if (p) return p.pointName || p.deviceName || p.pointCode;
  return alarm.location || '';
}

function sourceText(alarm) {
  return alarm && alarm.source ? alarm.source.name : '人工登錄';
}

// summary.latestId grew since the last poll -> a new alarm. The first poll (prev undefined) never counts.
function isNewAlarm(prevLatestId, latestId) {
  if (prevLatestId === undefined) return false;
  if (latestId === null || latestId === undefined) return false;
  return prevLatestId === null || Number(latestId) > Number(prevLatestId);
}

// Manual entry: level, message 1–200, pointId or location (≤100), occurredAt not in the future, note ≤500.
function manualAlarmErrors(form, now) {
  const errors = {};
  if (![1, 2, 3, 4].includes(Number(form.level))) errors.level = '請選擇等級';
  const message = String(form.message || '').trim();
  if (!message || message.length > 200) errors.message = '請輸入 1～200 字的訊息';
  const location = String(form.location || '').trim();
  if (!form.pointId && !location) errors.location = '請選擇點位或輸入位置';
  if (location.length > 100) errors.location = '位置最多 100 字';
  if (form.occurredAt) {
    const t = new Date(form.occurredAt).getTime();
    if (!Number.isFinite(t)) errors.occurredAt = '請輸入正確的時間';
    else if (t > (now || Date.now()) + 60 * 1000) errors.occurredAt = '發生時間不可晚於現在';
  }
  if (String(form.note || '').length > 500) errors.note = '備註最多 500 字';
  return errors;
}

const POINT_CODE = /^[A-Za-z0-9\-_.:/]{1,50}$/;

function isValidPointCode(code) {
  return POINT_CODE.test(String(code || ''));
}

// IPv4, IPv6 or CIDR, one per line (or comma separated).
function parseIpList(text) {
  return String(text || '')
    .split(/[\s,，、]+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

function isValidIpOrCidr(value) {
  const [addr, prefix, extra] = String(value).split('/');
  if (extra !== undefined) return false;
  const v4 = /^(25[0-5]|2[0-4]\d|1?\d?\d)(\.(25[0-5]|2[0-4]\d|1?\d?\d)){3}$/.test(addr);
  const v6 = !v4 && /^[0-9a-fA-F:.]+$/.test(addr) && addr.includes(':') && (addr.match(/::/g) || []).length <= 1;
  if (!v4 && !v6) return false;
  if (prefix === undefined) return true;
  if (!/^\d{1,3}$/.test(prefix)) return false;
  return Number(prefix) <= (v4 ? 32 : 128);
}

// -> '' or an error message for the 白名單 field (max 20).
function ipListError(list) {
  if (list.length > 20) return 'IP 白名單最多 20 筆';
  const bad = list.find((ip) => !isValidIpOrCidr(ip));
  return bad ? `「${bad}」不是正確的 IP 或 CIDR` : '';
}

module.exports = {
  LEVEL_LABELS,
  LEVEL_BADGES,
  STATUS_LABELS,
  STATUS_BADGES,
  levelText,
  statusText,
  statusBadge,
  canAcknowledge,
  canResolve,
  pointText,
  sourceText,
  isNewAlarm,
  manualAlarmErrors,
  isValidPointCode,
  parseIpList,
  isValidIpOrCidr,
  ipListError,
};
