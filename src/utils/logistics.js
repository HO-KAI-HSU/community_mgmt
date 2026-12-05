// Package labels and helpers (stage C-2, spec 15 §0–2).

const STATUS_LABELS = {
  arrival: '待領取',
  overdue: '逾期未領',
  'pick-up': '已領取',
  'return-requested': '退件中',
  returned: '已退回',
  canceled: '已取消',
};
const STATUS_BADGES = {
  arrival: 'badge-warning',
  overdue: 'badge-danger',
  'pick-up': 'badge-success',
  'return-requested': 'badge-secondary',
  returned: 'badge-dark',
  canceled: 'badge-light',
};
const TEMPERATURE_LABELS = { normal: '常溫', chilled: '冷藏', frozen: '冷凍' };
const TEMPERATURE_BADGES = { normal: 'badge-light', chilled: 'badge-info', frozen: 'badge-primary' };

// List tabs (wireframe 6.4) -> status filter.
const TAB_STATUSES = {
  waiting: 'arrival,overdue',
  picked: 'pick-up',
  returns: 'return-requested,returned',
};

function isWaiting(status) {
  return status === 'arrival' || status === 'overdue';
}

function isReturning(status) {
  return status === 'return-requested';
}

// "待領 3 天" for unclaimed packages; '' otherwise.
function waitingText(item) {
  if (!item || !isWaiting(item.status) || item.waitingDays === null || item.waitingDays === undefined) return '';
  return item.waitingDays === 0 ? '今天到件' : `待領 ${item.waitingDays} 天`;
}

// Return registration: carrier required (≤30), tracking number ≤100, note ≤200.
function returnRegisterErrors(form) {
  const errors = {};
  const carrier = String(form.carrier || '').trim();
  if (!carrier || carrier.length > 30) errors.carrier = '請輸入 1～30 字的物流公司';
  if (String(form.trackingNumber || '').length > 100) errors.trackingNumber = '退件單號最多 100 字';
  if (String(form.note || '').length > 200) errors.note = '備註最多 200 字';
  return errors;
}

// Batch registration: one package per line, "戶別, 物品, 單號, 寄件者, 收件人".
// -> { items, errors: [line messages] }; blank lines are skipped.
function parseBatchLines(text, defaults) {
  const items = [];
  const errors = [];
  String(text || '').split(/\r?\n/).forEach((line, index) => {
    if (!line.trim()) return;
    const cells = line.split(/[,，\t]/).map((cell) => cell.trim());
    const [householdUid, thingsName, trackingNumber, sender, recipientName] = cells;
    if (!householdUid) {
      errors.push(`第 ${index + 1} 行沒有戶別`);
      return;
    }
    const item = { householdUid, logisticsType: (defaults && defaults.logisticsType) || '一般包裹' };
    if (thingsName) item.logisticsThingsName = thingsName;
    if (trackingNumber) item.trackingNumber = trackingNumber;
    if (sender) item.logisticsSender = sender;
    if (recipientName) item.recipientName = recipientName;
    if (defaults && defaults.temperature) item.temperature = defaults.temperature;
    if (defaults && defaults.storageLocation) item.storageLocation = defaults.storageLocation;
    items.push(item);
  });
  if (items.length > 50) errors.push('一次最多 50 筆');
  return { items, errors };
}

// "1.6 天"; null -> "—".
function daysText(value) {
  if (value === null || value === undefined) return '—';
  return `${Number(Number(value).toFixed(1))} 天`;
}

module.exports = {
  STATUS_LABELS,
  STATUS_BADGES,
  TEMPERATURE_LABELS,
  TEMPERATURE_BADGES,
  TAB_STATUSES,
  isWaiting,
  isReturning,
  waitingText,
  returnRegisterErrors,
  parseBatchLines,
  daysText,
};
