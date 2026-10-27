// Asset labels and change rules shown in the UI (stage B-1, spec 08).
// Which change types are allowed comes from the API (asset.allowedChangeTypes).

const STATUS_LABELS = {
  in_stock: '在庫',
  in_use: '使用中',
  loaned: '借出',
  repairing: '維修中',
  faulty: '故障',
  idle: '閒置',
  dispose_requested: '報廢申請中',
  disposed: '已報廢',
};

const STATUS_BADGES = {
  in_stock: 'badge-info',
  in_use: 'badge-success',
  loaned: 'badge-primary',
  repairing: 'badge-warning',
  faulty: 'badge-danger',
  idle: 'badge-secondary',
  dispose_requested: 'badge-warning',
  disposed: 'badge-dark',
};

const KIND_LABELS = { fixed: '固定資產', general: '一般' };

const RETURN_CONDITION_LABELS = { good: '良好', damaged: '損壞', missing: '遺失' };

// Form fields each change type asks for. reason: 'required' | 'optional'.
const CHANGE_TYPES = {
  repair: { label: '送修', cost: true, reason: 'optional' },
  repair_done: { label: '維修完成', cost: true, reason: 'optional', toStatus: true },
  faulty: { label: '故障', reason: 'required' },
  idle: { label: '閒置', reason: 'optional' },
  activate: { label: '恢復使用', reason: 'optional', toStatus: true },
  transfer: { label: '調撥', reason: 'optional', toArea: true },
  dispose_request: { label: '報廢申請', reason: 'required' },
  dispose_approve: { label: '報廢核准', reason: 'optional' },
  dispose_reject: { label: '報廢駁回', reason: 'required' },
};

const SERVICE_CATEGORY_SUGGESTIONS = ['機電', '消防', '弱電', '電梯', '給排水', '清潔', '園藝', '保全', '空調', '其他'];

// Request body for POST assets/{uid}/changes from the form values.
function buildChangePayload(type, form) {
  const rule = CHANGE_TYPES[type] || {};
  const body = { type };
  if (rule.cost && form.cost !== '' && form.cost !== null && form.cost !== undefined) {
    body.cost = Number(form.cost);
  }
  if (form.reason) {
    body.reason = form.reason;
  }
  if (rule.toStatus) {
    body.toStatus = form.toStatus || 'in_use';
  }
  if (rule.toArea) {
    body.toAreaId = form.toAreaId ? Number(form.toAreaId) : null;
  }
  return body;
}

// Client-side checks matching the spec; returns { field: message }.
function validateChange(type, form, currentAreaId) {
  const rule = CHANGE_TYPES[type] || {};
  const errors = {};
  if (rule.reason === 'required' && !form.reason) {
    errors.reason = '請填寫原因';
  }
  if (form.reason && form.reason.length > 500) {
    errors.reason = '原因最多 500 字';
  }
  if (rule.cost && form.cost !== '' && form.cost !== null && form.cost !== undefined) {
    const cost = Number(form.cost);
    if (!Number.isInteger(cost) || cost < 0 || cost > 999999999) {
      errors.cost = '費用需為 0～999,999,999 的整數';
    }
  }
  if (rule.toArea) {
    if (!form.toAreaId) {
      errors.toAreaId = '請選擇調撥到的區域';
    } else if (currentAreaId && String(form.toAreaId) === String(currentAreaId)) {
      errors.toAreaId = '不可與目前區域相同';
    }
  }
  return errors;
}

// "NT$1,200,000"; null/undefined -> fallback
function formatMoney(value, fallback = '—') {
  if (value === null || value === undefined || value === '') {
    return fallback;
  }
  return `NT$${Number(value).toLocaleString('en-US')}`;
}

module.exports = {
  STATUS_LABELS,
  STATUS_BADGES,
  KIND_LABELS,
  RETURN_CONDITION_LABELS,
  CHANGE_TYPES,
  SERVICE_CATEGORY_SUGGESTIONS,
  buildChangePayload,
  validateChange,
  formatMoney,
};
