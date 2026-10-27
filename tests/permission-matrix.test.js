const assert = require('assert');
const { buildMatrix, toggleAction, toPermissionsPayload, groupRows, sameMatrix } = require('../src/utils/permissionMatrix');

const modules = [
  { module: 'account', name: '帳號與權限', group: '系統', actions: ['view', 'edit', 'export'] },
  { module: 'audit', name: '稽核紀錄', group: '系統', actions: ['view', 'export'] },
  { module: 'announcement', name: '社區公告', group: '效能管理', actions: ['view', 'edit', 'export'] },
];

const rows = buildMatrix(modules, [{ module: 'announcement', view: true, edit: true, export: false }]);
assert.deepStrictEqual(rows[2], {
  module: 'announcement', name: '社區公告', group: '效能管理', actions: ['view', 'edit', 'export'],
  view: true, edit: true, export: false,
});
assert.strictEqual(rows[0].view, false);
// Unsupported action is always false
assert.strictEqual(rows[1].edit, false);

// edit or export also checks view
const audit = toggleAction(rows[1], 'export', true);
assert.strictEqual(audit.export, true);
assert.strictEqual(audit.view, true);
// unsupported action is ignored
assert.strictEqual(toggleAction(rows[1], 'edit', true).edit, false);
// clearing view clears the rest
const cleared = toggleAction(rows[2], 'view', false);
assert.deepStrictEqual([cleared.view, cleared.edit, cleared.export], [false, false, false]);
// original row untouched
assert.strictEqual(rows[2].edit, true);

const edited = [rows[0], audit, rows[2]];
assert.deepStrictEqual(toPermissionsPayload(edited), [
  { module: 'audit', view: true, edit: false, export: true },
  { module: 'announcement', view: true, edit: true, export: false },
]);

assert.deepStrictEqual(groupRows(rows).map((g) => [g.group, g.rows.length]), [['系統', 2], ['效能管理', 1]]);
assert.strictEqual(sameMatrix(rows, buildMatrix(modules, [{ module: 'announcement', view: true, edit: true }])), true);
assert.strictEqual(sameMatrix(rows, edited), false);

console.log('permission-matrix test passed');
