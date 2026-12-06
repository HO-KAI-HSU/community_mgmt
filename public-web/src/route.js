// "/s/7Hq2…" -> { page: 'signage', code }; "/m/abc" -> { page: 'maintenance', code }.
// Codes are Base64Url, so only [A-Za-z0-9_-] is accepted.
export function parseRoute(pathname) {
  const match = String(pathname || '').match(/^\/([sm])\/([A-Za-z0-9_-]{8,128})\/?$/);
  if (!match) return { page: 'none', code: '' };
  return { page: match[1] === 's' ? 'signage' : 'maintenance', code: match[2] };
}

// Reads the API body; throws an Error with the API message on failure.
export async function readJson(res) {
  let body = null;
  try {
    body = await res.json();
  } catch (e) {
    body = null;
  }
  if (res.ok && body && body.success !== false) return body.data !== undefined ? body.data : body;
  const message = (body && body.error && body.error.message) || (body && body.message) || `連線失敗（${res.status}）`;
  const error = new Error(message);
  error.status = res.status;
  throw error;
}
