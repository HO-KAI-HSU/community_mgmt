<template>
  <div>
    <!-- Navbar -->
    <nav class="main-header navbar navbar-expand navbar-white navbar-light">
      <ul class="navbar-nav">
        <li class="nav-item">
          <a class="nav-link" data-widget="pushmenu" href="#" role="button" aria-label="切換選單">
            <i class="fas fa-bars"></i>
          </a>
        </li>
      </ul>

      <ul class="navbar-nav ml-auto">
        <li v-if="auth.state.preview" class="nav-item d-flex align-items-center mr-2">
          <span class="badge badge-warning" title="public/config.js 的 previewAuth 為 true，未經登入">預覽模式</span>
        </li>
        <li v-if="showAlarmBadge" class="nav-item">
          <router-link
            to="/alarms"
            :class="['nav-link', 'alarm-badge', { flashing: alarms.state.flashing }]"
            :title="alarmTitle"
            :aria-label="alarmTitle"
            data-test="alarm-badge"
            @click="alarms.seen()"
          >
            <i class="fas fa-exclamation-triangle"></i> 告警
            <span :class="['badge', 'ml-1', alarmCount ? 'badge-danger' : 'badge-light']">{{ alarmCount }}</span>
          </router-link>
        </li>
        <li class="nav-item dropdown">
          <a class="nav-link dropdown-toggle" href="#" role="button" data-toggle="dropdown" aria-haspopup="true" aria-expanded="false">
            {{ userLabel }}
          </a>
          <div class="dropdown-menu dropdown-menu-right">
            <a v-if="!auth.state.preview" class="dropdown-item" href="#" @click.prevent="passwordOpen = true">
              <i class="fas fa-key mr-2"></i>變更密碼
            </a>
            <a v-if="showAlarmBadge" class="dropdown-item" href="#" @click.prevent="alarms.setSound(!alarms.state.sound)">
              <i :class="['mr-2', alarms.state.sound ? 'fas fa-volume-up' : 'fas fa-volume-mute']"></i>新告警提示音：{{ alarms.state.sound ? '開' : '關' }}
            </a>
            <a v-if="!auth.state.preview" class="dropdown-item" href="#" @click.prevent="confirmLogout">
              <i class="fas fa-sign-out-alt mr-2"></i>登出
            </a>
            <span v-else class="dropdown-item-text text-muted small">預覽模式不需登出</span>
          </div>
        </li>
      </ul>
    </nav>

    <!-- Sidebar -->
    <aside class="main-sidebar sidebar-dark-primary elevation-4">
      <router-link to="/" class="brand-link">
        <img src="../assets/logo.png" class="brand-image" style="opacity: 0.8" alt="" />
        <span class="brand-text font-weight-light">{{ brandName }}</span>
      </router-link>

      <div class="sidebar">
        <nav class="mt-2">
          <ul class="nav nav-pills nav-sidebar flex-column" role="menu">
            <template v-for="(section, sectionIndex) in visibleMenu" :key="section.group || `section-${sectionIndex}`">
              <li v-if="section.group" class="nav-header">{{ section.group }}</li>
              <li v-for="item in section.items" :key="item.route || item.label" class="nav-item">
                <a v-if="item.external" :href="item.href" target="_blank" rel="noopener" class="nav-link">
                  <i :class="['nav-icon', item.icon]"></i>
                  <p>{{ item.label }} <i class="fas fa-external-link-alt small ml-1"></i></p>
                </a>
                <router-link v-else :to="item.route" class="nav-link" :exact-active-class="item.route === '/' ? 'active' : ''" :active-class="item.route === '/' ? '' : 'active'">
                  <i :class="['nav-icon', item.icon]"></i>
                  <p>{{ item.label }}</p>
                </router-link>
              </li>
            </template>
          </ul>
        </nav>
      </div>
    </aside>

    <div class="content-wrapper">
      <router-view />
    </div>

    <idle-logout-modal v-if="!auth.state.preview" @logout="logoutNow" />
    <change-password-modal :show="passwordOpen" @close="passwordOpen = false" @changed="afterPasswordChanged" />
  </div>
</template>

<script>
import auth from "../stores/auth";
import menu from "../config/menu";
import IdleLogoutModal from "../components/IdleLogoutModal.vue";
import ChangePasswordModal from "../components/ChangePasswordModal.vue";
import alarmSummary from "../stores/alarmSummary";

export default {
  name: "AdminLayout",
  components: { IdleLogoutModal, ChangePasswordModal },
  data() {
    return { auth, alarms: alarmSummary, passwordOpen: false };
  },
  computed: {
    user() {
      return auth.state.user || {};
    },
    userLabel() {
      const roleName = this.user.staffRole && this.user.staffRole.name;
      return roleName ? `${this.user.displayName}（${roleName}）` : this.user.displayName || "";
    },
    brandName() {
      return this.user.communityName ? `${this.user.communityName} 管理後台` : "社區管理後台";
    },
    // The header badge polls alarms/summary; preview mode has no backend session.
    showAlarmBadge() {
      return !auth.state.preview && auth.can("alarm:view");
    },
    alarmCount() {
      const summary = alarmSummary.state.summary;
      return (summary && summary.unresolved) || 0;
    },
    alarmTitle() {
      const summary = alarmSummary.state.summary;
      if (!summary) return "告警管理";
      return `未結告警 ${summary.unresolved} 筆（未處理 ${summary.open} 筆）`;
    },
    visibleMenu() {
      const portalUrl = this.user.baPortalUrl;
      return menu
        .map((section) => ({
          ...section,
          items: section.items
            .filter((item) => auth.can(item.permission))
            // 中央監控 opens the BA portal from system settings; hidden when it isn't set.
            .filter((item) => !item.external || portalUrl)
            .map((item) => (item.external ? { ...item, href: portalUrl } : item)),
        }))
        .filter((section) => section.items.length);
    },
  },
  watch: {
    showAlarmBadge: {
      immediate: true,
      handler(on) {
        if (on) alarmSummary.start();
        else alarmSummary.stop();
      },
    },
  },
  beforeUnmount() {
    alarmSummary.stop();
  },
  methods: {
    confirmLogout() {
      confirm("請問是否要登出？", () => this.logoutNow());
    },
    afterPasswordChanged() {
      this.passwordOpen = false;
      this.$router.replace({ name: "Login", query: { reason: "password" } });
    },
    async logoutNow() {
      alarmSummary.stop();
      await auth.logout();
      this.$router.replace({ name: "Login" });
    },
  },
};
</script>

<style scoped>
.alarm-badge.flashing {
  animation: alarm-flash 1s step-start infinite;
  border-radius: 4px;
}
@keyframes alarm-flash {
  50% {
    background: #dc3545;
    color: #fff;
  }
}
@media (prefers-reduced-motion: reduce) {
  .alarm-badge.flashing {
    animation: none;
    background: #dc3545;
    color: #fff;
  }
}
</style>
