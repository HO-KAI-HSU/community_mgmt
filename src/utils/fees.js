// Fee labels, amounts and form checks (stage C-3, spec 17).

const STATUS_LABELS = { unpaid: '未繳', partial: '部分繳納', paid: '已繳清', void: '已作廢' };
const STATUS_BADGES = { unpaid: 'badge-warning', partial: 'badge-info', paid: 'badge-success', void: 'badge-light' };
const METHOD_LABELS = { cash: '現金', transfer: '匯款', other: '其他' };

// 2084 -> "2,084"; null -> "—".
function money(value) {
  if (value === null || value === undefined || value === '') return '—';
  const n = Math.round(Number(value));
  if (!Number.isFinite(n)) return '—';
  return n.toLocaleString('en-US');
}

// ㎡ -> 坪, 2 decimals (spec 17 §0).
function pingFromArea(area) {
  const n = Number(area);
  if (area === null || area === undefined || area === '' || !Number.isFinite(n)) return null;
  return Math.round(n * 0.3025 * 100) / 100;
}

// Overdue bills read 逾期 n 天 next to the status.
function statusText(bill) {
  if (!bill) return '';
  const base = bill.statusName || STATUS_LABELS[bill.status] || bill.status;
  return bill.overdue ? `${base}・逾期 ${bill.overdueDays} 天` : base;
}

function statusBadge(bill) {
  if (bill && bill.overdue) return 'badge-danger';
  return STATUS_BADGES[bill && bill.status] || 'badge-light';
}

// "2026-12" -> "2027-01"
function addMonths(month, delta) {
  const [y, m] = String(month).split('-').map(Number);
  const index = y * 12 + (m - 1) + delta;
  const year = Math.floor(index / 12);
  return `${year}-${String((index % 12) + 1).padStart(2, '0')}`;
}

// Payment: amount 1..balance, method, paidOn not after today, receiptNo ≤30, note ≤200.
function paymentErrors(form, balance, today) {
  const errors = {};
  const amount = Number(form.amount);
  if (!Number.isInteger(amount) || amount < 1) errors.amount = '請輸入 1 以上的整數金額';
  else if (balance !== undefined && balance !== null && amount > balance) errors.amount = `金額超過未繳餘額 ${money(balance)} 元`;
  if (!METHOD_LABELS[form.method]) errors.method = '請選擇繳費方式';
  if (!form.paidOn) errors.paidOn = '請選擇繳費日';
  else if (today && form.paidOn > today) errors.paidOn = '繳費日不可晚於今天';
  if (String(form.receiptNo || '').length > 30) errors.receiptNo = '收據號碼最多 30 字';
  if (String(form.note || '').length > 200) errors.note = '備註最多 200 字';
  return errors;
}

// Rate: effectiveMonth not before this month, unit price 0–10,000 (2 decimals), due day 1–28.
function settingErrors(form, thisMonth) {
  const errors = {};
  if (!/^\d{4}-\d{2}$/.test(String(form.effectiveMonth || ''))) errors.effectiveMonth = '請選擇生效月份';
  else if (thisMonth && form.effectiveMonth < thisMonth) errors.effectiveMonth = '生效月份不可早於本月';
  const price = Number(form.unitPricePerPing);
  if (form.unitPricePerPing === '' || !Number.isFinite(price) || price < 0 || price > 10000 || Math.round(price * 100) !== price * 100) {
    errors.unitPricePerPing = '每坪單價需為 0～10,000，最多小數 2 位';
  }
  const day = Number(form.dueDay);
  if (!Number.isInteger(day) || day < 1 || day > 28) errors.dueDay = '繳費日需為每月 1～28 日';
  return errors;
}

// Household setting -> PUT body. mode: "area" (null), "fixed" (amount), "exempt" (0).
function householdPayload(form) {
  let fixedAmount = null;
  if (form.mode === 'fixed') fixedAmount = Number(form.fixedAmount);
  if (form.mode === 'exempt') fixedAmount = 0;
  return {
    fixedAmount,
    items: (form.items || []).filter((i) => i.itemId).map((i) => ({ itemId: Number(i.itemId), quantity: Number(i.quantity) })),
    note: form.note || null,
  };
}

function householdErrors(form) {
  const errors = {};
  if (form.mode === 'fixed') {
    const n = Number(form.fixedAmount);
    if (form.fixedAmount === '' || !Number.isInteger(n) || n < 1) errors.fixedAmount = '請輸入 1 以上的整數金額（免收請選「免收」）';
  }
  const ids = (form.items || []).filter((i) => i.itemId).map((i) => String(i.itemId));
  if (new Set(ids).size !== ids.length) errors.items = '同一個項目只能設定一次';
  if ((form.items || []).some((i) => i.itemId && (!Number.isInteger(Number(i.quantity)) || Number(i.quantity) < 1 || Number(i.quantity) > 20))) {
    errors.items = '數量需為 1～20';
  }
  return errors;
}

function percent(value) {
  if (value === null || value === undefined) return '—';
  return `${Number(Number(value).toFixed(1))}%`;
}

module.exports = {
  STATUS_LABELS,
  STATUS_BADGES,
  METHOD_LABELS,
  money,
  pingFromArea,
  statusText,
  statusBadge,
  addMonths,
  paymentErrors,
  settingErrors,
  householdPayload,
  householdErrors,
  percent,
};
