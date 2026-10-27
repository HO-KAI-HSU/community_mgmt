// Login tokens for this browser tab (sessionStorage).
//
// "Duplicate tab" copies sessionStorage, so two tabs would share one refresh token.
// The backend treats a reused refresh token as a leak and logs the account out everywhere.
// To avoid that, each tab marks itself in window.name and in a BroadcastChannel;
// a tab whose copied session belongs to another tab drops the tokens and logs in again.

const STORAGE_KEY = 'cm.admin.session';
const TAB_PREFIX = 'cm-tab-';
const CHANNEL_NAME = 'cm-admin-session';

let current = null;
let channel = null;
const duplicateListeners = [];

function newTabId() {
  return TAB_PREFIX + Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
}

function readStorage() {
  try {
    const raw = window.sessionStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch (error) {
    return null;
  }
}

function writeStorage(value) {
  try {
    if (value) {
      window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(value));
    } else {
      window.sessionStorage.removeItem(STORAGE_KEY);
    }
  } catch (error) {
    // Storage blocked: keep the session in memory only.
  }
}

function dropSession() {
  current = null;
  writeStorage(null);
}

// Another tab answering for our tabId means this tab is a copy.
function setupChannel() {
  if (typeof BroadcastChannel === 'undefined' || channel) {
    return;
  }
  channel = new BroadcastChannel(CHANNEL_NAME);
  channel.onmessage = (event) => {
    const message = event.data || {};
    if (!current || message.tabId !== current.tabId) {
      return;
    }
    if (message.type === 'who-has' && message.nonce !== channel.nonce) {
      channel.postMessage({ type: 'i-have', tabId: current.tabId, nonce: message.nonce });
    } else if (message.type === 'i-have' && message.nonce === channel.nonce) {
      dropSession();
      duplicateListeners.forEach((listener) => listener());
    }
  };
}

function load() {
  const stored = readStorage();
  if (!stored || !stored.tabId || !stored.accessToken) {
    dropSession();
    return;
  }
  // window.name survives reloads of the same tab but not a copy into a new tab.
  if (window.name !== stored.tabId) {
    dropSession();
    return;
  }
  current = stored;
  setupChannel();
  if (channel) {
    channel.nonce = Math.random().toString(36).slice(2);
    channel.postMessage({ type: 'who-has', tabId: current.tabId, nonce: channel.nonce });
  }
}

load();

export default {
  getAccessToken() {
    return current ? current.accessToken : null;
  },

  getRefreshToken() {
    return current ? current.refreshToken : null;
  },

  hasSession() {
    return !!(current && current.accessToken);
  },

  // Stores the tokens from auth/login or auth/refresh.
  save(tokens) {
    const tabId = (current && current.tabId) || newTabId();
    window.name = tabId;
    current = {
      tabId,
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
      expiresAt: Date.now() + (Number(tokens.expiresIn) || 0) * 1000,
    };
    writeStorage(current);
    setupChannel();
  },

  clear() {
    dropSession();
  },

  // Called when this tab turns out to be a copy of another logged-in tab.
  onDuplicateTab(listener) {
    duplicateListeners.push(listener);
  },
};
