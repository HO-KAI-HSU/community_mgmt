function normalizeRuleFilePayloadEntries(value) {
  if (Array.isArray(value)) {
    return value;
  }
  return value ? [value] : [];
}

function readEntryValue(entry, keys) {
  const normalizedKeyMap = Object.keys(entry).reduce((result, key) => {
    result[key.toLowerCase()] = key;
    return result;
  }, {});

  for (const key of keys) {
    const originalKey = normalizedKeyMap[key.toLowerCase()];
    if (!originalKey) {
      continue;
    }
    if (entry[originalKey] !== undefined && entry[originalKey] !== null && entry[originalKey] !== '') {
      return entry[originalKey];
    }
  }
  return undefined;
}

function buildRuleFilePayload(entries) {
  const normalizedEntries = normalizeRuleFilePayloadEntries(entries);
  return normalizedEntries
    .map((entry) => {
      if (typeof entry === 'string') {
        return entry.trim() ? { fileName: entry.trim(), type: 'file' } : null;
      }
      if (!entry || typeof entry !== 'object') {
        return null;
      }
      const fileName = readEntryValue(entry, ['fileName', 'name', 'originalName']) || '';
      if (!fileName) {
        return null;
      }
      const result = { fileName, type: entry.type || 'file' };
      const fileUrl = readEntryValue(entry, ['fileUrl', 'url']);
      if (fileUrl) {
        result.fileUrl = fileUrl;
      }
      const filePath = readEntryValue(entry, ['filePath', 'path']);
      if (filePath) {
        result.filePath = filePath;
      }
      if (entry.id !== undefined && entry.id !== null) {
        result.id = entry.id;
      }
      return result;
    })
    .filter(Boolean);
}

module.exports = {
  buildRuleFilePayload,
};
