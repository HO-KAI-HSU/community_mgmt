// Logged-in admin user and permissions ("module:action" strings from GET auth/me).
import { reactive } from 'vue';
import api from '../plugins/api';
import session from '../plugins/session';

// Preview mode: on localhost, while the backend has no admin login yet,
// set `previewAuth: true` in public/config.js to skip login with every permission granted.
function isPreviewEnabled() {
  const appConfig = typeof config !== 'undefined' ? config : {}; // eslint-disable-line no-undef
  const isLocal = /^(localhost|127\.0\.0\.1|\[::1\])$/i.test(window.location.hostname);
  return !!appConfig.previewAuth && isLocal;
}

const PREVIEW_USER = {
  userUid: 'preview',
  displayName: '預覽管理員',
  account: 'preview',
  staffRole: { id: 0, code: 'preview', name: '全部權限', isSystem: true },
  permissions: [],
  communityName: '',
  baPortalUrl: '',
};

const state = reactive({
  user: null,
  permissions: [],
  preview: false,
});

let readyPromise = null;

function setUser(user) {
  state.user = user || null;
  state.permissions = user && Array.isArray(user.permissions) ? [...user.permissions] : [];
}

function resetLocal() {
  session.clear();
  setUser(null);
}

const auth = {
  state,

  // Loads the current user once per page load. The router waits for it.
  ready() {
    if (!readyPromise) {
      readyPromise = (async () => {
        if (isPreviewEnabled()) {
          state.preview = true;
          setUser(PREVIEW_USER);
          return;
        }
        if (!session.hasSession()) {
          return;
        }
        try {
          const res = await api.getMe();
          setUser(res.data);
        } catch (error) {
          resetLocal();
        }
      })();
    }
    return readyPromise;
  },

  isLoggedIn() {
    return !!state.user;
  },

  // perm: "rule:edit". Preview mode allows everything.
  can(perm) {
    if (state.preview) {
      return true;
    }
    if (!perm) {
      return true;
    }
    return state.permissions.includes(perm);
  },

  async login(account, password) {
    const res = await api.login(account, password);
    session.save(res.data);
    setUser(res.data.user);
    return res.data.user;
  },

  // Re-reads auth/me, e.g. after changing your own role or your role's permissions.
  async reloadMe() {
    if (state.preview || !session.hasSession()) {
      return;
    }
    const res = await api.getMe();
    setUser(res.data);
  },

  async changePassword(currentPassword, newPassword) {
    await api.changePassword(currentPassword, newPassword);
    // The backend ends every session of this account, including this one.
    resetLocal();
  },

  async logout() {
    const refreshToken = session.getRefreshToken();
    if (refreshToken) {
      try {
        await api.logout(refreshToken);
      } catch (error) {
        // Logging out locally is enough if the server call fails.
      }
    }
    resetLocal();
  },

  // Session ended elsewhere (refresh failed, duplicate tab): forget it without calling the server.
  clearLocal() {
    if (!state.preview) {
      resetLocal();
    }
  },
};

export default auth;
