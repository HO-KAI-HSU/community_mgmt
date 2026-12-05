// Facility reservation status and usage helpers (stage C-2, spec 15 §0, §5).

const RESERVATION_STATUS_LABELS = {
  pending: '待審核',
  approved: '已核准',
  rejected: '已駁回',
  checked_in: '使用中',
  completed: '已結束',
  no_show: '未到',
  cancelled: '已取消',
};
const RESERVATION_STATUS_BADGES = {
  pending: 'badge-warning',
  approved: 'badge-info',
  rejected: 'badge-danger',
  checked_in: 'badge-success',
  completed: 'badge-secondary',
  no_show: 'badge-dark',
  cancelled: 'badge-light',
};
const CHECKIN_TYPE_LABELS = { qr: '掃碼', staff: '管理室代為入場' };
const CHECKOUT_TYPE_LABELS = { resident: '住戶結束', staff: '管理室代為結束', auto: '未離場（自動結束）' };

// Usage tabs (wireframe 6.6 使用中（未離場）/ 使用紀錄) -> facilities/usage params.
function usageParams(tab, today, range) {
  if (tab === 'in_use') return { status: 'in_use' };
  if (tab === 'auto') return { status: 'auto', date: today };
  if (tab === 'no_show') return { status: 'no_show', date: today };
  const params = {};
  if (range && range.from) params.from = range.from;
  if (range && range.to) params.to = range.to;
  if (range && range.status) params.status = range.status;
  return params;
}

function overtimeText(minutes) {
  const m = Number(minutes) || 0;
  if (m <= 0) return '';
  return m >= 60 ? `已超時 ${Math.floor(m / 60)} 小時 ${m % 60} 分` : `已超時 ${m} 分`;
}

// Status shown in usage lists: completed + auto reads 未離場.
function usageStatusText(r) {
  if (!r) return '';
  if (r.status === 'completed' && r.checkoutType === 'auto') return '未離場';
  return r.statusName || RESERVATION_STATUS_LABELS[r.status] || r.status;
}

// Staff check-in window: 15 minutes before the start until the end (409 otherwise).
function canCheckIn(r, now) {
  if (!r || r.status !== 'approved') return false;
  const t = now || Date.now();
  return t >= Date.parse(r.startedAt) - 15 * 60 * 1000 && t < Date.parse(r.endAt);
}

// undo-checkout: completed by a resident or staff, before the slot ends.
function canUndoCheckout(r, now) {
  if (!r || r.status !== 'completed') return false;
  if (r.checkoutType !== 'resident' && r.checkoutType !== 'staff') return false;
  return (now || Date.now()) < Date.parse(r.endAt);
}

// maxPeople: null/0 means no limit.
function maxPeopleText(value) {
  return value ? `${value} 人` : '不限';
}

module.exports = {
  RESERVATION_STATUS_LABELS,
  RESERVATION_STATUS_BADGES,
  CHECKIN_TYPE_LABELS,
  CHECKOUT_TYPE_LABELS,
  usageParams,
  overtimeText,
  usageStatusText,
  canCheckIn,
  canUndoCheckout,
  maxPeopleText,
};
