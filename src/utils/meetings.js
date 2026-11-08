// Owners' meeting labels and proxy / threshold helpers (stage B-5, spec 12).

const TYPE_LABELS = { regular: '定期', extraordinary: '臨時' };
const STATUS_LABELS = { draft: '草稿', published: '已發佈', in_progress: '進行中', closed: '已結束' };
const STATUS_BADGES = { draft: 'badge-secondary', published: 'badge-info', in_progress: 'badge-success', closed: 'badge-dark' };
const ATTENDANCE_LABELS = { absent: '未報到', present: '本人出席', proxy: '代理出席', left: '已簽退' };
const ATTENDANCE_BADGES = { absent: 'badge-light', present: 'badge-success', proxy: 'badge-primary', left: 'badge-secondary' };
const RESOLUTION_LABELS = { ordinary: '一般決議', special: '特別決議' };
const RESULT_LABELS = { pending: '未表決', passed: '通過', rejected: '不通過' };
const RESULT_BADGES = { pending: 'badge-light', passed: 'badge-success', rejected: 'badge-danger' };

// Same rule as the backend: NFKC (full-width -> half-width), drop all whitespace, ignore case.
function normalizeProxyName(name) {
  const text = String(name || '');
  const nfkc = typeof text.normalize === 'function' ? text.normalize('NFKC') : text;
  return nfkc.replace(/\s+/g, '').toLowerCase();
}

function isAttending(status) {
  return status === 'present' || status === 'proxy';
}

// Households the named proxy already represents (proxy status only), from the attendee list.
// -> { households, ratio } with ratio in % (sum of ownershipRatio)
function proxyTotals(attendees, proxyName, excludeId) {
  const key = normalizeProxyName(proxyName);
  if (!key) return { households: 0, ratio: 0 };
  return (attendees || []).reduce((acc, a) => {
    if (a.attendanceStatus === 'proxy' && a.id !== excludeId && normalizeProxyName(a.proxyName) === key) {
      acc.households += 1;
      acc.ratio += Number(a.ownershipRatio) || 0;
    }
    return acc;
  }, { households: 0, ratio: 0 });
}

// Would one more household (ratio %) go over the limit?
// Limits: total households × limitRatio, and total ratio × limitRatio (spec 12 §3).
function exceedsProxyLimit(current, addRatio, totalHouseholds, totalRatio, limitRatio) {
  const limit = Number(limitRatio) || 0.2;
  const households = current.households + 1;
  const ratio = current.ratio + (Number(addRatio) || 0);
  const eps = 1e-9;
  return households > totalHouseholds * limit + eps || ratio > totalRatio * limit + eps;
}

function percentText(value, digits) {
  if (value === null || value === undefined || value === '') return '—';
  const n = Number(value);
  if (!Number.isFinite(n)) return '—';
  return `${Number(n.toFixed(digits === undefined ? 2 : digits))}%`;
}

// "人數與持分都需超過 50%" / "人數與持分都需達 66.67% 以上"
function thresholdText(t) {
  if (!t) return '';
  const same = Number(t.householdRequired) === Number(t.ratioRequired);
  const verb = t.inclusive ? '達' : '超過';
  const tail = t.inclusive ? ' 以上' : '';
  const min = t.minHouseholds ? `出席需 ${t.minHouseholds} 戶以上，且` : '';
  if (same) return `${min}人數與持分都需${verb} ${percentText(t.householdRequired)}${tail}`;
  return `${min}人數需${verb} ${percentText(t.householdRequired)}${tail}，持分需${verb} ${percentText(t.ratioRequired)}${tail}`;
}

// Ratio (%) a household counts for: over 1/5 is capped (spec 12 §4). quorum.cappedHouseholds lists them.
function countedRatio(attendee, quorum) {
  const capped = ((quorum && quorum.cappedHouseholds) || []).find((c) => c.householdUid === attendee.householdUid);
  return capped ? Number(capped.countedRatio) || 0 : Number(attendee.ownershipRatio) || 0;
}

// Thresholds that apply to the meeting, in a stable order. A reconvened meeting has only "reconvened".
function thresholdList(thresholds) {
  const order = ['ordinary', 'special', 'reconvened'];
  const source = thresholds || {};
  const keys = Object.keys(source).sort((a, b) => {
    const ia = order.indexOf(a);
    const ib = order.indexOf(b);
    return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib);
  });
  return keys.map((key) => ({ key, ...source[key] }));
}

// Vote by totals: approve + reject can't exceed the attendance.
function voteTotalsError(form, baseHouseholds, baseRatio) {
  const fields = ['approveHouseholds', 'approveRatio', 'rejectHouseholds', 'rejectRatio'];
  for (const field of fields) {
    const value = form[field];
    if (value === '' || value === null || value === undefined || !Number.isFinite(Number(value)) || Number(value) < 0) {
      return '請填寫贊成與反對的戶數與持分（0 以上）';
    }
  }
  if (!Number.isInteger(Number(form.approveHouseholds)) || !Number.isInteger(Number(form.rejectHouseholds))) {
    return '戶數需為整數';
  }
  if (Number(form.approveHouseholds) + Number(form.rejectHouseholds) > baseHouseholds) {
    return `贊成與反對合計不可超過出席戶數（${baseHouseholds} 戶）`;
  }
  if (Number(form.approveRatio) + Number(form.rejectRatio) > Number(baseRatio) + 1e-6) {
    return `贊成與反對持分合計不可超過出席持分（${percentText(baseRatio, 4)}）`;
  }
  return '';
}

module.exports = {
  TYPE_LABELS,
  STATUS_LABELS,
  STATUS_BADGES,
  ATTENDANCE_LABELS,
  ATTENDANCE_BADGES,
  RESOLUTION_LABELS,
  RESULT_LABELS,
  RESULT_BADGES,
  normalizeProxyName,
  isAttending,
  proxyTotals,
  exceedsProxyLimit,
  percentText,
  thresholdText,
  thresholdList,
  countedRatio,
  voteTotalsError,
};
