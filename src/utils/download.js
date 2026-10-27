// Reads the file name from a Content-Disposition header.
// Prefers the RFC 5987 form (filename*=UTF-8''...) used for Chinese names.
function parseContentDispositionFilename(header) {
  if (!header) {
    return '';
  }
  const extended = header.match(/filename\*\s*=\s*([^']*)'[^']*'([^;]+)/i);
  if (extended) {
    try {
      return decodeURIComponent(extended[2].trim().replace(/^"|"$/g, ''));
    } catch (error) {
      // fall through to the plain form
    }
  }
  const plain = header.match(/filename\s*=\s*("([^"]*)"|[^;]+)/i);
  if (plain) {
    return (plain[2] !== undefined ? plain[2] : plain[1]).trim();
  }
  return '';
}

module.exports = { parseContentDispositionFilename };
