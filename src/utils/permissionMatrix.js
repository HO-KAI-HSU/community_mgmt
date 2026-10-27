// Role permission matrix (stage A spec section 5).
// modules: GET permission-modules -> [{ module, name, group, actions: ['view','edit','export'] }]
// role.permissions: [{ module, view, edit, export }] (only modules with at least one action)

const ACTIONS = ['view', 'edit', 'export'];

// One row per module, grouped in the order the API lists them.
function buildMatrix(modules, rolePermissions) {
  const byModule = {};
  (rolePermissions || []).forEach((item) => {
    if (item && item.module) {
      byModule[item.module] = item;
    }
  });
  return (modules || []).map((mod) => {
    const current = byModule[mod.module] || {};
    const row = {
      module: mod.module,
      name: mod.name || mod.module,
      group: mod.group || '',
      actions: Array.isArray(mod.actions) ? mod.actions.filter((a) => ACTIONS.includes(a)) : [],
    };
    ACTIONS.forEach((action) => {
      row[action] = row.actions.includes(action) && !!current[action];
    });
    return row;
  });
}

// Checking edit or export also checks view; unchecking view clears edit and export.
function toggleAction(row, action, checked) {
  const next = { ...row };
  if (!next.actions.includes(action)) {
    return next;
  }
  next[action] = !!checked;
  if (checked && action !== 'view' && next.actions.includes('view')) {
    next.view = true;
  }
  if (!checked && action === 'view') {
    next.edit = false;
    next.export = false;
  }
  return next;
}

// Body for PUT staff-roles/{id}/permissions: only modules with at least one action.
function toPermissionsPayload(rows) {
  return (rows || [])
    .filter((row) => row.view || row.edit || row.export)
    .map((row) => ({ module: row.module, view: !!row.view, edit: !!row.edit, export: !!row.export }));
}

// Rows grouped for display: [{ group, rows }]
function groupRows(rows) {
  const groups = [];
  const index = {};
  (rows || []).forEach((row) => {
    const key = row.group || '其他';
    if (index[key] === undefined) {
      index[key] = groups.length;
      groups.push({ group: key, rows: [] });
    }
    groups[index[key]].rows.push(row);
  });
  return groups;
}

function sameMatrix(a, b) {
  return JSON.stringify(toPermissionsPayload(a)) === JSON.stringify(toPermissionsPayload(b));
}

module.exports = { ACTIONS, buildMatrix, toggleAction, toPermissionsPayload, groupRows, sameMatrix };
