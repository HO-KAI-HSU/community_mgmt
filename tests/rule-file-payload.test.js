const assert = require('assert');
const { buildRuleFilePayload } = require('../src/utils/ruleFilePayload');

function run() {
  const stringEntries = buildRuleFilePayload(['a.pdf', 'b.png']);
  assert.deepStrictEqual(stringEntries, [
    { fileName: 'a.pdf', type: 'file' },
    { fileName: 'b.png', type: 'file' },
  ]);

  const objectEntries = buildRuleFilePayload([
    { id: 3, name: 'uploaded.pdf', fileUrl: '/files/uploaded.pdf' },
    { fileName: 'photo.png', filePath: '/tmp/photo.png' },
  ]);

  assert.deepStrictEqual(objectEntries, [
    { id: 3, fileName: 'uploaded.pdf', type: 'file', fileUrl: '/files/uploaded.pdf' },
    { fileName: 'photo.png', type: 'file', filePath: '/tmp/photo.png' },
  ]);

  const pascalCaseEntries = buildRuleFilePayload([
    { FileName: 'server.pdf', FileUrl: '/upload/server.pdf', FilePath: 'upload/server.pdf' },
  ]);

  assert.deepStrictEqual(pascalCaseEntries, [
    { fileName: 'server.pdf', type: 'file', fileUrl: '/upload/server.pdf', filePath: 'upload/server.pdf' },
  ]);

  const mixedCaseEntries = buildRuleFilePayload([
    { fileName: 'mixed.pdf', FILEURL: '/upload/mixed.pdf', filepath: 'upload/mixed.pdf' },
  ]);

  assert.deepStrictEqual(mixedCaseEntries, [
    { fileName: 'mixed.pdf', type: 'file', fileUrl: '/upload/mixed.pdf', filePath: 'upload/mixed.pdf' },
  ]);

  const emptyEntries = buildRuleFilePayload([]);
  assert.deepStrictEqual(emptyEntries, []);

  console.log('rule-file-payload test passed');
}

run();
