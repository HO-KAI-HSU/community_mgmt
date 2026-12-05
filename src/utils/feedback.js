// Feedback labels and reply checks (stage C-1, spec 14 §0, §5–6).

const CATEGORY_LABELS = { suggestion: '建議', repair: '報修', complaint: '抱怨', other: '其他' };
const STATUS_LABELS = { open: '待處理', in_progress: '處理中', resolved: '已解決', closed: '已結案' };
const STATUS_BADGES = { open: 'badge-danger', in_progress: 'badge-warning', resolved: 'badge-success', closed: 'badge-secondary' };
// PATCH can set these (never back to open).
const SETTABLE_STATUSES = ['in_progress', 'resolved', 'closed'];
const MAX_PHOTOS = 3;

// Only resolved or closed feedback can count as a yearly improvement.
function canSetImprovement(status) {
  return status === 'resolved' || status === 'closed';
}

// Closed feedback takes no replies (409); it can be reopened as in_progress.
function canReply(status) {
  return status !== 'closed';
}

// Known message authors only; the API may add types later (e.g. internal notes).
function visibleMessages(messages) {
  return (messages || []).filter((m) => m.authorType === 'resident' || m.authorType === 'staff');
}

function replyError(content, photos) {
  const text = String(content || '').trim();
  const count = (photos || []).length;
  if (count > MAX_PHOTOS) return `照片最多 ${MAX_PHOTOS} 張`;
  if (!text && !count) return '請輸入回覆內容或附上照片';
  if (text.length > 1000) return '回覆最多 1000 字';
  return '';
}

// "18.5" hours -> "18.5 小時"; null -> "—".
function hoursText(value) {
  if (value === null || value === undefined) return '—';
  return `${Number(Number(value).toFixed(1))} 小時`;
}

module.exports = {
  CATEGORY_LABELS,
  STATUS_LABELS,
  STATUS_BADGES,
  SETTABLE_STATUSES,
  MAX_PHOTOS,
  canSetImprovement,
  canReply,
  visibleMessages,
  replyError,
  hoursText,
};
