// Maintenance plan labels and helpers (stage B-2, spec 09).

const PERIOD_LABELS = { week: '每週', month: '每月', quarter: '每季', half_year: '每半年', year: '每年' };

const SCHEDULE_STATUS_LABELS = { pending: '待保養', overdue: '逾期', done: '已完成', skipped: '已略過' };
const SCHEDULE_STATUS_BADGES = { pending: 'badge-info', overdue: 'badge-danger', done: 'badge-success', skipped: 'badge-secondary' };

const RESULT_LABELS = { done: '正常完成', abnormal: '發現異常' };

const MEETING_RESOLUTION_AMOUNT = 100000;

// "每月 1 次" / "每季 2 次"
function frequencyLabel(period, frequency) {
  return `${PERIOD_LABELS[period] || period} ${frequency} 次`;
}

// Text and color for days until a contract/license expires.
function expiryLabel(daysToExpire) {
  if (daysToExpire === null || daysToExpire === undefined) {
    return { text: '不會到期', className: 'text-muted' };
  }
  if (daysToExpire < 0) {
    return { text: `已過期 ${-daysToExpire} 天`, className: 'text-danger font-weight-bold' };
  }
  if (daysToExpire === 0) {
    return { text: '今天到期', className: 'text-danger font-weight-bold' };
  }
  if (daysToExpire <= 30) {
    return { text: `${daysToExpire} 天後到期`, className: 'text-danger' };
  }
  if (daysToExpire <= 60) {
    return { text: `${daysToExpire} 天後到期`, className: 'text-warning' };
  }
  return { text: `${daysToExpire} 天後到期`, className: 'text-muted' };
}

// Validates POST maintenance-plans/{uid}/items rows; returns { index: message }.
function validateItems(items) {
  const errors = {};
  (items || []).forEach((item, index) => {
    if (!item.assetUid && !item.assetCategoryId) {
      errors[index] = '請選擇資產或類別';
    } else if (item.assetCategoryId && !item.title) {
      errors[index] = '整個類別需填項目名稱';
    } else if (!PERIOD_LABELS[item.period]) {
      errors[index] = '請選擇週期';
    } else if (!Number.isInteger(item.frequency) || item.frequency < 1 || item.frequency > 31) {
      errors[index] = '頻次需為 1～31';
    }
  });
  return errors;
}

module.exports = {
  PERIOD_LABELS,
  SCHEDULE_STATUS_LABELS,
  SCHEDULE_STATUS_BADGES,
  RESULT_LABELS,
  MEETING_RESOLUTION_AMOUNT,
  frequencyLabel,
  expiryLabel,
  validateItems,
};
