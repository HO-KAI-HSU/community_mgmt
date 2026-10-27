import { createApp } from "vue";
import App from "./App.vue";
import router from "./router";
import lang from "./assets/js/lang";
import api from "./plugins/api";
import session from "./plugins/session";
import auth from "./stores/auth";
import filterPlugin from "./plugins/filter";
import validatePlugin from "./plugins/validate";
import fileUploadPlugin from "./plugins/fileupload";
import datatablePlugin from "./plugins/datatable";
import authPlugin from "./plugins/auth";
import modalPlugin, { nativeAlert, nativeConfirm } from "./plugins/modal";

import "./plugins/utils";

import "./assets/css/backend.css";
import "./assets/css/community-admin.css";

Array.prototype.remove = function () {
  var what;
  var a = arguments;
  var L = a.length;
  var ax;
  while (L && this.length) {
    what = a[--L];
    while ((ax = this.indexOf(what)) !== -1) {
      this.splice(ax, 1);
    }
  }
  return this;
};

Array.prototype.groupBy = function (callback) {
  return this.reduce(function (groups, item) {
    const val = callback(item);
    groups[val] = groups[val] || [];
    groups[val].push(item);
    return groups;
  }, {});
};

// Session can't be used any more (refresh failed, token revoked, tab copied): back to login.
function goToLogin() {
  // Preview mode has no session to end; pages that need login just show the API error.
  if (auth.state.preview) {
    return;
  }
  auth.clearLocal();
  const current = router.currentRoute.value;
  if (current.name === "Login") {
    return;
  }
  const query = { reason: "expired" };
  if (current.fullPath && current.fullPath !== "/") {
    query.redirect = current.fullPath;
  }
  router.replace({ name: "Login", query });
}

api.setUnauthenticatedHandler(goToLogin);
session.onDuplicateTab(goToLogin);

const app = createApp(App);

app.use(router);
app.use(filterPlugin);
app.use(validatePlugin);
app.use(fileUploadPlugin);
app.use(datatablePlugin);
app.use(authPlugin);
app.use(modalPlugin);

app.config.globalProperties.$lang = lang;
app.config.globalProperties.$api = api;
window.$api = api;

function bindGlobalDialogHelpers() {
  window.alert = (msg, callback) => {
    nativeAlert(msg);
    if (callback) {
      callback(true);
    }
  };

  window.confirm = (msg, callback) => {
    const value = nativeConfirm(msg);
    if (value && callback) {
      callback(value);
    }
    return value;
  };
}

function bindGlobalBlockingHelpers() {
  const loadingEl = document.getElementById("loading");

  const showLoading = () => {
    if (loadingEl) {
      loadingEl.style.display = "block";
      loadingEl.style.pointerEvents = "auto";
    }
  };

  const hideLoading = () => {
    if (loadingEl) {
      loadingEl.style.display = "none";
      loadingEl.style.pointerEvents = "none";
    }
  };

  const cleanupBlockingLayers = () => {
    hideLoading();

    if (!document.querySelector(".modal.show")) {
      document.querySelectorAll(".modal-backdrop").forEach((backdrop) => {
        backdrop.remove();
      });
      document.body.classList.remove("modal-open");
      document.body.style.removeProperty("overflow");
      document.body.style.removeProperty("padding-right");
    }

    if (window.innerWidth >= 992) {
      const sidebarOverlay = document.getElementById("sidebar-overlay");
      if (sidebarOverlay) {
        sidebarOverlay.style.display = "none";
        sidebarOverlay.style.pointerEvents = "none";
      }
    }
  };

  window.blockUI = showLoading;
  window.unblockUI = cleanupBlockingLayers;

  cleanupBlockingLayers();
  setTimeout(cleanupBlockingLayers, 0);
  router.afterEach(() => {
    setTimeout(cleanupBlockingLayers, 0);
  });
  window.addEventListener("resize", cleanupBlockingLayers);
}

bindGlobalDialogHelpers();

app.mount("#app");

bindGlobalBlockingHelpers();
