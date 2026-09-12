import user from '../plugins/user'
import $ from "jquery";

function normalizeKeys(rawKey, binding) {
    var key = rawKey;

    // Vue 3 directives use binding.value, while Vue 2 often relied on expression strings.
    if (key === undefined || key === null) {
        key = binding ? binding.value : undefined;
    }
    if ((key === undefined || key === null || key === '') && binding && typeof binding.expression === 'string') {
        key = binding.expression;
    }
    if ((key === undefined || key === null || key === '') && binding && binding.arg) {
        key = binding.arg;
    }

    if (Array.isArray(key)) {
        return key
            .map(function (item) { return String(item).trim().replace(/^['\"]|['\"]$/g, ''); })
            .filter(function (item) { return !!item; });
    }

    if (typeof key === 'string') {
        return key
            .split(',')
            .map(function (item) { return item.trim().replace(/^['\"]|['\"]$/g, ''); })
            .filter(function (item) { return !!item; });
    }

    if (key === undefined || key === null) {
        return [];
    }

    return [String(key).trim()];
}

function normalizeRoles(role) {
    if (Array.isArray(role)) {
        return role.map(function (item) { return String(item).trim(); });
    }
    if (typeof role === 'string') {
        return role
            .split(',')
            .map(function (item) { return item.trim(); })
            .filter(function (item) { return !!item; });
    }
    return [];
}

function isAuth(rawKey, binding) {
    var u = user.user || {};
    var keys = normalizeKeys(rawKey, binding);
    if (!keys.length) {
        return false;
    }

    var roles = normalizeRoles(u.role);
    if (!roles.length) {
        return false;
    }

    return keys.some(function (key) {
        return roles.indexOf(key) >= 0;
    });
}

function removeElement(el) {
    setTimeout(function () {
        if (el && el.parentNode) {
            $(el).remove();
        }
    });
}

function applyAuthDirective(el, binding) {
    if (!isAuth(undefined, binding)) {
        removeElement(el);
    }
}

function applyNotAuthDirective(el, binding) {
    if (isAuth(undefined, binding)) {
        removeElement(el);
    }
}

export default {
    install(app) {
        app.directive('auth', {
            mounted: applyAuthDirective,
            updated: applyAuthDirective,
        });

        app.directive('notAuth', {
            mounted: applyNotAuthDirective,
            updated: applyNotAuthDirective,
        });
    },
};