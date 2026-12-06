// Vendor report checks (spec 09 §7).

export const STATUS_TEXT = { pending: '未完成', done: '已完成', none: '本期無排程' };

// Phone: 09 + 8 digits; name 1–50 characters.
export function checkLogin(login) {
  if (!/^09\d{8}$/.test(String(login.phone || ''))) return '手機請輸入 09 開頭的 10 碼';
  const name = String(login.name || '').trim();
  if (!name || name.length > 50) return '請輸入姓名';
  return '';
}

// Result done/abnormal; abnormal needs a note; up to 3 photos of 10 MB; next date not in the past.
export function checkReport(form, photos, today) {
  if (form.result !== 'done' && form.result !== 'abnormal') return '請選擇結果';
  if (form.result === 'abnormal' && !String(form.note || '').trim()) return '異常請填寫備註';
  if (String(form.note || '').length > 500) return '備註最多 500 字';
  if (form.nextDueDate && today && form.nextDueDate < today) return '下次維養日不可早於今天';
  const list = photos || [];
  if (list.length > 3) return '照片最多 3 張';
  if (list.some((f) => f.size > 10 * 1024 * 1024)) return '每張照片需在 10 MB 以內';
  return '';
}

export function todayTaipei(now) {
  return new Date((now || Date.now()) + 8 * 3600 * 1000).toISOString().slice(0, 10);
}
