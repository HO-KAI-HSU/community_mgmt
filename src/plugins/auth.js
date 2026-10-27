// Permission helpers for templates.
//   $can('rule:edit')                 -> true/false (reactive)
//   v-can="'rule:edit'"               -> hides the element without the permission
// The backend checks permissions on every endpoint; these only tidy up the UI.
import auth from '../stores/auth';

function applyCan(el, binding) {
  const perms = [].concat(binding.value || []);
  const allowed = perms.length === 0 || perms.some((perm) => auth.can(perm));
  if (el._canOriginalDisplay === undefined) {
    el._canOriginalDisplay = el.style.display;
  }
  el.style.display = allowed ? el._canOriginalDisplay : 'none';
}

export default {
  install(app) {
    app.config.globalProperties.$can = (perm) => auth.can(perm);
    app.config.globalProperties.$auth = auth;
    app.directive('can', {
      mounted: applyCan,
      updated: applyCan,
    });
  },
};
