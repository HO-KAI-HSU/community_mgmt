// Visitor labels and form checks (stage C-1, spec 14 §0–1).
const { formatTaipeiDate, todayTaipeiDate } = require('./datetime');

const STATUS_LABELS = { booked: '已預約', arrived: '在場', left: '已離開', cancelled: '已取消', no_show: '未到' };
const STATUS_BADGES = { booked: 'badge-info', arrived: 'badge-success', left: 'badge-secondary', cancelled: 'badge-light', no_show: 'badge-warning' };
const PURPOSE_LABELS = { visit: '親友', vendor: '廠商', delivery: '送貨', other: '其他' };
const ID_TYPE_LABELS = { national_id: '身分證', driver_license: '駕照', passport: '護照', resident_permit: '居留證', other: '其他' };
const SOURCE_LABELS = { resident_booking: '住戶預約', desk: '櫃台登記' };

// "A 棟 12F-1" or 無特定對象.
function householdText(visitor) {
  return visitor && visitor.household ? visitor.household.label || visitor.household.householdUid : '無特定對象';
}

// Cancelled and no-show visitors can't be edited (409).
function canEditVisitor(visitor) {
  return !!visitor && visitor.status !== 'cancelled' && visitor.status !== 'no_show';
}

// undo-leave works only for visitors who left today (Taiwan date).
function canUndoLeave(visitor, today) {
  if (!visitor || visitor.status !== 'left' || !visitor.leftAt) return false;
  return formatTaipeiDate(visitor.leftAt) === (today || todayTaipeiDate());
}

// Shown before leave; reminds the desk to take the access card back.
function leaveConfirmText(visitor) {
  const base = `${visitor.visitorName} 離開？`;
  return visitor.accessCardNo ? `${base}\n請收回門禁卡 ${visitor.accessCardNo}。` : base;
}

// Desk check-in / edit / arrive fields. mode "arrive" checks only the fields arrive accepts.
function visitorFormErrors(form, mode) {
  const errors = {};
  const arriveOnly = mode === 'arrive';
  if (!arriveOnly) {
    const name = String(form.visitorName || '').trim();
    if (!name || name.length > 50) errors.visitorName = '請輸入 1～50 字的姓名';
    if (!PURPOSE_LABELS[form.purposeType]) errors.purposeType = '請選擇事由';
    if (String(form.phone || '').length > 20) errors.phone = '電話最多 20 字';
    if (String(form.reason || '').length > 100) errors.reason = '事由說明最多 100 字';
  }
  const people = Number(form.peopleCount);
  if (!Number.isInteger(people) || people < 1 || people > 50) errors.peopleCount = '人數需為 1～50';
  const last4 = String(form.idLast4 || '');
  if (last4 && !/^[A-Za-z0-9]{4}$/.test(last4)) errors.idLast4 = '證件號碼請輸入後 4 碼';
  if (last4 && !form.idType) errors.idType = '請選擇證件類型';
  if (String(form.accessCardNo || '').length > 20) errors.accessCardNo = '門禁卡號最多 20 字';
  if (String(form.note || '').length > 200) errors.note = '備註最多 200 字';
  return errors;
}

module.exports = {
  STATUS_LABELS,
  STATUS_BADGES,
  PURPOSE_LABELS,
  ID_TYPE_LABELS,
  SOURCE_LABELS,
  householdText,
  canEditVisitor,
  canUndoLeave,
  leaveConfirmText,
  visitorFormErrors,
};
