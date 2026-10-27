// Announcement labels and content helpers (stage A spec section 11).

const TYPE_LABELS = {
  general: '一般',
  event: '活動',
  meeting: '會議',
  maintenance: '維修保養',
  outage: '停水停電',
  tender: '招標',
  contract: '簽約',
  finance: '財務',
  emergency: '緊急',
};

const STATUS_LABELS = {
  draft: '草稿',
  scheduled: '已上架（未到上架日）',
  active: '上架中',
  expired: '已過期',
};

const STATUS_BADGES = {
  draft: 'badge-secondary',
  scheduled: 'badge-info',
  active: 'badge-success',
  expired: 'badge-light',
};

const FILE_PATH = '/api/v1/admin/files/';

function escapeRegExp(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// Content images are stored as relative file URLs ("/api/v1/admin/files/...").
// The editor runs on another origin, so prefix the API host to show them...
function toEditorHtml(html, host) {
  if (!html || !host) {
    return html || '';
  }
  const base = host.replace(/\/$/, '');
  return html.replace(/(<img\b[^>]*\bsrc\s*=\s*["'])(\/api\/v1\/admin\/files\/)/gi, `$1${base}$2`);
}

// ...and strip it again before saving, so the API sees its own file URLs.
function toApiHtml(html, host) {
  if (!html) {
    return '';
  }
  let result = html;
  if (host) {
    const base = escapeRegExp(host.replace(/\/$/, ''));
    result = result.replace(new RegExp(`(<img\\b[^>]*\\bsrc\\s*=\\s*["'])${base}(${escapeRegExp(FILE_PATH)})`, 'gi'), '$1$2');
  }
  // An editor with nothing typed produces "<p></p>".
  return /^<p>\s*<\/p>$/i.test(result.trim()) ? '' : result;
}

// "2026-10-27" -> "10/27"
function shortDate(dateText) {
  const match = String(dateText || '').match(/^\d{4}-(\d{2})-(\d{2})$/);
  return match ? `${match[1]}/${match[2]}` : '';
}

// "10/27 ~ 11/03" or "10/27 ~ —" when there is no end date.
function periodLabel(startDate, endDate) {
  return `${shortDate(startDate) || '—'} ~ ${shortDate(endDate) || '—'}`;
}

module.exports = { TYPE_LABELS, STATUS_LABELS, STATUS_BADGES, toEditorHtml, toApiHtml, shortDate, periodLabel };
