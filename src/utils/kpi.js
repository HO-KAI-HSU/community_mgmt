// KPI cards, signage and patrol report helpers (stage C-4, spec 18).

// 96.2 + "%" -> "96.2%"; 1.6 + "天" -> "1.6 天"; null -> "—".
function valueText(value, unit) {
  if (value === null || value === undefined) return '—';
  const n = Number(Number(value).toFixed(1));
  return unit === '%' ? `${n}%` : `${n} ${unit || ''}`.trim();
}

// Change vs the previous period: { text, direction: up|down|flat, good: true|false|null }.
function delta(card) {
  if (!card || card.value === null || card.value === undefined || card.previousValue === null || card.previousValue === undefined) return null;
  const diff = Math.round((Number(card.value) - Number(card.previousValue)) * 10) / 10;
  if (diff === 0) return { text: '持平', direction: 'flat', good: null };
  const direction = diff > 0 ? 'up' : 'down';
  const good = card.betterWhen === 'lower' ? diff < 0 : diff > 0;
  const unit = card.unit === '%' ? ' 個百分點' : ` ${card.unit || ''}`;
  return { text: `${diff > 0 ? '+' : '−'}${Math.abs(diff)}${unit.trimEnd()}`, direction, good };
}

// Sparkline geometry for 12 points in a width × height box; null values break the line.
// -> { segments: ["x,y x,y", ...], points: [{ x, y, label, value }] }
function sparkline(trend, width, height, pad) {
  const p = pad === undefined ? 3 : pad;
  const list = trend || [];
  const values = list.map((t) => t.value).filter((v) => v !== null && v !== undefined).map(Number);
  if (!values.length) return { segments: [], points: [] };
  let min = Math.min(...values);
  let max = Math.max(...values);
  if (min === max) {
    min -= 1;
    max += 1;
  }
  const step = list.length > 1 ? (width - p * 2) / (list.length - 1) : 0;
  const points = [];
  const segments = [];
  let current = [];
  list.forEach((t, i) => {
    const x = Math.round((p + i * step) * 10) / 10;
    if (t.value === null || t.value === undefined) {
      if (current.length) segments.push(current.join(' '));
      current = [];
      points.push({ x, y: null, label: t.label, value: null });
      return;
    }
    const y = Math.round((height - p - ((Number(t.value) - min) / (max - min)) * (height - p * 2)) * 10) / 10;
    current.push(`${x},${y}`);
    points.push({ x, y, label: t.label, value: Number(t.value) });
  });
  if (current.length) segments.push(current.join(' '));
  return { segments, points };
}

// Average cards carry sampleCount; rate cards carry numerator / denominator.
function basisText(card) {
  if (!card) return '';
  if (card.sampleCount !== null && card.sampleCount !== undefined) return `依 ${card.sampleCount} 件計算`;
  if (card.numerator !== null && card.numerator !== undefined && card.denominator) return `${card.numerator} / ${card.denominator}`;
  return '';
}

// A signage that hasn't fetched content for over an hour is probably off.
function signageOffline(lastSeenAt, now) {
  if (!lastSeenAt) return true;
  return (now || Date.now()) - Date.parse(lastSeenAt) > 60 * 60 * 1000;
}

const ISSUE_STATUS_LABELS = { open: '待處理', in_progress: '處理中', resolved: '已處理' };
const ISSUE_STATUS_BADGES = { open: 'badge-danger', in_progress: 'badge-warning', resolved: 'badge-success' };

// "5/5"; incomplete tasks are flagged.
function completionText(task) {
  return `${task.doneCount}/${task.totalCount}`;
}

// QR sheet: split points into pages of n (A4, 6 per page).
function pages(list, size) {
  const result = [];
  for (let i = 0; i < (list || []).length; i += size) result.push(list.slice(i, i + size));
  return result;
}

module.exports = {
  valueText,
  delta,
  sparkline,
  basisText,
  signageOffline,
  ISSUE_STATUS_LABELS,
  ISSUE_STATUS_BADGES,
  completionText,
  pages,
};
